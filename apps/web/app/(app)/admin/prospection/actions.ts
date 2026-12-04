'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/data/viewer';
import { trouverParHandle } from '@/lib/data/crm';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { lireCible, recupererProfil, type TikTokProfile } from '@/lib/crm/tiktok';
import { noterProfil, notationConfiguree } from '@/lib/crm/score';
import { fr, t } from '@/messages/fr';

/**
 * Actions du CRM. TOUTES commencent par `admin()` : masquer un bouton dans
 * l'interface ne protège rien, c'est ici que la décision est prise. La RLS
 * (politique is_admin()) refuserait de toute façon l'écriture — mais on ne
 * compte pas sur une seule barrière.
 */
async function admin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) throw new Error('réservé à l’administrateur');
  return viewer;
}

const C = fr.crm;

export type Echec = { ok: false; message: string };

/* ------------------------------------------------------------------ */
/*  Analyse d'un lien TikTok                                           */
/* ------------------------------------------------------------------ */

export interface Fiche extends TikTokProfile {
  niche: string | null;
  summary: string | null;
  score: number | null;
  reason: string | null;
  scoreModel: string | null;
}

export type Analyse =
  | { ok: true; fiche: Fiche; source: string; missing: string[]; warning: string | null; scoreOff: boolean }
  | { ok: false; message: string; existingId?: string };

/**
 * Lit le lien, récupère ce qui est public, puis demande à Claude une niche,
 * un résumé et un score. N'écrit rien : l'admin vérifie la fiche avant
 * d'enregistrer.
 */
export async function analyser(entree: string): Promise<Analyse> {
  await admin();
  const lu = lireCible(String(entree ?? ''));
  if (!lu.ok) return { ok: false, message: lu.raison };

  const deja = await trouverParHandle(lu.cible.handle);
  if (deja) return { ok: false, message: C.duplicate, existingId: deja.id };

  const { profile, source, missing, warning } = await recupererProfil(lu.cible);
  const note = await noterProfil(profile);

  return {
    ok: true,
    source,
    missing: missing as string[],
    warning,
    scoreOff: !notationConfiguree(),
    fiche: {
      ...profile,
      niche: note?.niche ?? null,
      summary: note?.resume ?? null,
      score: note?.score ?? null,
      reason: note?.raison ?? null,
      scoreModel: note?.model ?? null,
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Enregistrement                                                     */
/* ------------------------------------------------------------------ */

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable()
    .catch(null);

const entier = z.coerce
  .number()
  .int()
  .min(0)
  .max(100_000_000_000)
  .nullable()
  .catch(null);

const ficheSchema = z.object({
  handle: z.string().trim().regex(/^[A-Za-z0-9._]{1,24}$/, 'Pseudo TikTok invalide.'),
  url: texte(300),
  displayName: texte(120),
  avatarUrl: texte(1000),
  bio: texte(2000),
  followers: entier,
  videos: entier,
  likes: entier,
  email: z.string().trim().email().nullable().catch(null),
  instagram: texte(60),
  links: z.array(z.object({ label: z.string().max(80), url: z.string().max(500) })).max(8).catch([]),
  niche: texte(40),
  summary: texte(600),
  score: z.coerce.number().int().min(0).max(100).nullable().catch(null),
  reason: texte(600),
  scoreModel: texte(60),
  source: texte(40),
  notes: texte(4000),
});

export type Creation = { ok: true; id: string } | Echec;

export async function creerProspect(raw: unknown): Promise<Creation> {
  const viewer = await admin();
  const parsed = ficheSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Fiche invalide.' };
  const f = parsed.data;
  if (isFixtureMode()) return { ok: true, id: 'pr-mina' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('prospects')
    .insert({
      tiktok_handle: f.handle,
      tiktok_url: f.url ?? `https://www.tiktok.com/@${f.handle}`,
      display_name: f.displayName,
      avatar_url: f.avatarUrl,
      bio: f.bio,
      followers: f.followers,
      videos: f.videos,
      likes: f.likes,
      email: f.email,
      instagram: f.instagram,
      links: f.links,
      niche: f.niche,
      content_summary: f.summary,
      fit_score: f.score,
      score_reason: f.reason,
      score_model: f.scoreModel,
      scored_at: f.score === null ? null : new Date().toISOString(),
      data_source: f.source ?? 'manuel',
      fetched_at: new Date().toISOString(),
      notes: f.notes,
      created_by: viewer.id,
    })
    .select('id')
    .single();

  // 23505 : l'index unique sur lower(tiktok_handle) a parlé. La détection de
  // doublon faite plus haut est un confort ; celle-ci est la vraie.
  if (error) return { ok: false, message: error.code === '23505' ? C.duplicate : 'Enregistrement impossible.' };

  await journal(data.id, { kind: 'created', to_status: 'nouveau', body: `Fiche créée (${f.source ?? 'manuel'}).` }, viewer.id);
  if (f.score !== null) {
    await journal(data.id, { kind: 'enrichment', body: `Score ${f.score}/100 — niche « ${f.niche ?? '?'} » (${f.scoreModel ?? 'modèle inconnu'}).` }, viewer.id);
  }
  revalidatePath('/admin/prospection');
  return { ok: true, id: data.id };
}

/* ------------------------------------------------------------------ */
/*  Modification d'une fiche                                           */
/* ------------------------------------------------------------------ */

export type Resultat = { ok: true; fixture?: boolean; message?: string } | Echec;

const STATUTS = [
  'a_qualifier',
  'nouveau',
  'a_contacter',
  'contacte',
  'en_attente',
  'interesse',
  'accepte',
  'refuse',
  'sans_reponse',
] as const;
const CANAUX = ['tiktok', 'instagram', 'email', 'autre'] as const;

export async function changerStatut(id: string, statut: string): Promise<Resultat> {
  const viewer = await admin();
  const s = z.enum(STATUTS).safeParse(statut);
  if (!s.success) return { ok: false, message: 'Statut inconnu.' };
  if (isFixtureMode()) return { ok: true, fixture: true };

  const supabase = await createClient();
  const { data: avant } = await supabase.from('prospects').select('status').eq('id', id).maybeSingle();
  if (!avant) return { ok: false, message: 'Fiche introuvable.' };
  if (avant.status === s.data) return { ok: true };

  const { error } = await supabase.from('prospects').update({ status: s.data }).eq('id', id);
  if (error) return { ok: false, message: 'Modification impossible.' };
  await journal(id, { kind: 'status', from_status: avant.status, to_status: s.data }, viewer.id);
  revalidatePath('/admin/prospection');
  revalidatePath(`/admin/prospection/${id}`);
  return { ok: true };
}

const noteSchema = z.object({ id: z.uuid(), body: z.string().trim().min(1).max(2000) });

export async function ajouterNote(raw: unknown): Promise<Resultat> {
  const viewer = await admin();
  const parsed = noteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'Note vide.' };
  if (isFixtureMode()) return { ok: true, fixture: true };
  await journal(parsed.data.id, { kind: 'note', body: parsed.data.body }, viewer.id);
  revalidatePath(`/admin/prospection/${parsed.data.id}`);
  return { ok: true };
}

const contactSchema = z.object({
  id: z.uuid(),
  channel: z.enum(CANAUX),
  body: z.string().trim().max(2000).optional(),
});

/** Note un contact : met à jour les dates, le canal, et avance le statut. */
export async function noterContact(raw: unknown): Promise<Resultat> {
  const viewer = await admin();
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'Contact invalide.' };
  const { id, channel, body } = parsed.data;
  if (isFixtureMode()) return { ok: true, fixture: true };

  const supabase = await createClient();
  const { data: avant } = await supabase.from('prospects').select('status, first_contact_at').eq('id', id).maybeSingle();
  if (!avant) return { ok: false, message: 'Fiche introuvable.' };

  const maintenant = new Date().toISOString();
  // Un premier contact fait passer « nouveau »/« à contacter » à « contacté ».
  // Un statut plus avancé n'est jamais ramené en arrière.
  const statut = avant.status === 'nouveau' || avant.status === 'a_contacter' ? ('contacte' as const) : avant.status;
  const { error } = await supabase
    .from('prospects')
    .update({ contact_channel: channel, last_contact_at: maintenant, first_contact_at: avant.first_contact_at ?? maintenant, status: statut })
    .eq('id', id);
  if (error) return { ok: false, message: 'Modification impossible.' };

  await journal(id, { kind: 'contact', channel, from_status: avant.status, to_status: statut, body: body || null }, viewer.id);
  revalidatePath('/admin/prospection');
  revalidatePath(`/admin/prospection/${id}`);
  return { ok: true };
}

const editionSchema = z.object({
  id: z.uuid(),
  displayName: texte(120),
  email: z.string().trim().email().nullable().catch(null),
  instagram: texte(60),
  niche: texte(40),
  summary: texte(600),
  followers: entier,
  videos: entier,
  likes: entier,
  notes: texte(4000),
});

export async function modifierFiche(raw: unknown): Promise<Resultat> {
  await admin();
  const parsed = editionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Fiche invalide.' };
  const { id, ...f } = parsed.data;
  if (isFixtureMode()) return { ok: true, fixture: true };

  const supabase = await createClient();
  const { error } = await supabase
    .from('prospects')
    .update({
      display_name: f.displayName,
      email: f.email,
      instagram: f.instagram,
      niche: f.niche,
      content_summary: f.summary,
      followers: f.followers,
      videos: f.videos,
      likes: f.likes,
      notes: f.notes,
    })
    .eq('id', id);
  if (error) return { ok: false, message: 'Modification impossible.' };
  revalidatePath('/admin/prospection');
  revalidatePath(`/admin/prospection/${id}`);
  return { ok: true };
}

export async function archiver(id: string, archived: boolean): Promise<Resultat> {
  await admin();
  if (isFixtureMode()) return { ok: true, fixture: true };
  const supabase = await createClient();
  const { error } = await supabase.from('prospects').update({ archived }).eq('id', id);
  if (error) return { ok: false, message: 'Modification impossible.' };
  revalidatePath('/admin/prospection');
  revalidatePath(`/admin/prospection/${id}`);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  Rafraîchissement et score                                          */
/* ------------------------------------------------------------------ */

/** Relit TikTok et recalcule le score, sans jamais écraser par du vide. */
export async function rafraichir(id: string): Promise<Resultat> {
  const viewer = await admin();
  if (isFixtureMode()) return { ok: true, fixture: true };
  const supabase = await createClient();
  const { data: p } = await supabase.from('prospects').select('*').eq('id', id).maybeSingle();
  if (!p) return { ok: false, message: 'Fiche introuvable.' };

  const lu = lireCible(p.tiktok_url ?? p.tiktok_handle);
  if (!lu.ok) return { ok: false, message: lu.raison };
  const { profile, source, warning } = await recupererProfil(lu.cible);

  // Une donnée perdue chez le fournisseur ne doit pas effacer une donnée
  // saisie à la main : on ne remplace que ce qui revient rempli.
  const garder = <T,>(neuf: T | null, ancien: T | null) => (neuf === null || neuf === '' ? ancien : neuf);
  const { error } = await supabase
    .from('prospects')
    .update({
      display_name: garder(profile.displayName, p.display_name),
      avatar_url: garder(profile.avatarUrl, p.avatar_url),
      bio: garder(profile.bio, p.bio),
      followers: garder(profile.followers, p.followers),
      videos: garder(profile.videos, p.videos),
      likes: garder(profile.likes, p.likes),
      email: garder(profile.email, p.email),
      instagram: garder(profile.instagram, p.instagram),
      links: profile.links.length ? profile.links : p.links,
      data_source: source,
      fetched_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) return { ok: false, message: 'Mise à jour impossible.' };
  await journal(id, { kind: 'enrichment', body: `Données relues (${source}).` }, viewer.id);
  revalidatePath(`/admin/prospection/${id}`);
  return { ok: true, message: warning ?? undefined };
}

export async function recalculerScore(id: string): Promise<Resultat> {
  const viewer = await admin();
  if (!notationConfiguree()) return { ok: false, message: C.scoreOff };
  if (isFixtureMode()) return { ok: true, fixture: true };

  const supabase = await createClient();
  const { data: p } = await supabase.from('prospects').select('*').eq('id', id).maybeSingle();
  if (!p) return { ok: false, message: 'Fiche introuvable.' };

  const note = await noterProfil({
    handle: p.tiktok_handle,
    url: p.tiktok_url ?? '',
    displayName: p.display_name,
    avatarUrl: p.avatar_url,
    bio: p.bio,
    followers: p.followers,
    videos: p.videos,
    likes: p.likes,
    email: p.email,
    instagram: p.instagram,
    links: (p.links as { label: string; url: string }[] | null) ?? [],
  });
  if (!note) return { ok: false, message: 'Le modèle n’a pas répondu. Réessaie dans un instant.' };

  const { error } = await supabase
    .from('prospects')
    .update({ niche: note.niche, content_summary: note.resume, fit_score: note.score, score_reason: note.raison, score_model: note.model, scored_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false, message: 'Enregistrement impossible.' };
  await journal(id, { kind: 'enrichment', body: `Score ${note.score}/100 — niche « ${note.niche} » (${note.model}).` }, viewer.id);
  revalidatePath(`/admin/prospection/${id}`);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  Promotion en affilié                                               */
/* ------------------------------------------------------------------ */

const promoSchema = z.object({ id: z.uuid(), email: z.string().trim().email().optional().or(z.literal('')) });

export type Promotion = { ok: true; code: string | null; message: string } | Echec;

/**
 * « Accepter comme affilié ».
 *
 * Le compte Storybloc est cherché par email dans auth.users, ce qui demande
 * la clé de service : `profiles` ne stocke pas l'adresse (elle vit dans
 * auth.users, et c'est très bien ainsi). Sans cette clé, on accepte quand
 * même la fiche — l'affiliation s'activera à l'inscription du créateur.
 *
 * La création de l'affilié elle-même est faite par promote_prospect() en
 * SQL : c'est elle qui garantit qu'on ne crée jamais de compte en double.
 */
export async function promouvoirEnAffilie(raw: unknown): Promise<Promotion> {
  await admin();
  const parsed = promoSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'Adresse email invalide.' };
  const { id, email } = parsed.data;
  if (isFixtureMode()) return { ok: true, code: 'lea7k2qd', message: t(C.promoted, { link: 'https://storybloc.fr/?ref=lea7k2qd' }) };

  const userId = email ? await trouverCompte(email) : null;

  const supabase = await createClient();
  const { data: affiliateId, error } = await supabase.rpc('promote_prospect', { p_prospect: id, p_user: userId });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/admin/prospection');
  revalidatePath(`/admin/prospection/${id}`);

  if (!affiliateId) return { ok: true, code: null, message: C.promotedPending };
  const { data: aff } = await supabase.from('affiliates').select('code').eq('id', affiliateId).maybeSingle();
  return { ok: true, code: aff?.code ?? null, message: t(C.promoted, { link: `/?ref=${aff?.code ?? ''}` }) };
}

/** Cherche un compte par email. Renvoie null si la clé de service manque. */
async function trouverCompte(email: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const cible = email.trim().toLowerCase();
  return data?.users.find((u) => u.email?.toLowerCase() === cible)?.id ?? null;
}

/* ------------------------------------------------------------------ */

async function journal(
  prospectId: string,
  e: { kind: 'created' | 'status' | 'contact' | 'note' | 'enrichment' | 'affiliate'; from_status?: string; to_status?: string; channel?: string; body?: string | null },
  by: string,
) {
  const supabase = await createClient();
  await supabase.from('prospect_events').insert({
    prospect_id: prospectId,
    kind: e.kind,
    from_status: (e.from_status ?? null) as never,
    to_status: (e.to_status ?? null) as never,
    channel: (e.channel ?? null) as never,
    body: e.body ?? null,
    created_by: by,
  });
}
