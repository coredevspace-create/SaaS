'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { SETS } from '@storybloc/shared';
import { getViewer } from '@/lib/data/viewer';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';
import { REGLES_DECOR, TYPE_MIME, controler } from '@/lib/catalogue/image-regles';
import { CATEGORIES_DECOR } from '@/lib/catalogue/types';

/**
 * Administration de la bibliothèque de décors.
 *
 * Même squelette que /admin/catalogue/personnages — c'est voulu : deux écrans
 * qui font le même geste (fiche, image, publication, ordre) doivent se
 * ressembler, pour l'administrateur comme pour celui qui relit le code.
 *
 * Une différence de fond, tout de même : `engine_set` est contraint à la
 * liste FERMÉE du moteur (SETS), ici comme en base. Une fiche n'invente
 * jamais un décor.
 */
async function admin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) throw new Error('réservé à l’administrateur');
  return viewer;
}

export type Echec = { ok: false; message: string };
export type Resultat = { ok: true } | Echec;

const APERCU: Echec = {
  ok: false,
  message: 'Mode aperçu : aucune écriture en base. Branche Supabase pour gérer le catalogue.',
};

const CHEMINS = ['/admin/catalogue/decors', '/app/nouvelle', '/start'] as const;
const rafraichir = () => CHEMINS.forEach((c) => revalidatePath(c));

const fiche = z.object({
  id: z.uuid().nullable(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Identifiant : minuscules, chiffres et tirets seulement.')
    .max(60),
  name: z.string().trim().min(1, 'Donne un nom montré.').max(40),
  engine_set: z.enum(SETS),
  category: z.enum(CATEGORIES_DECOR),
  blurb: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});

/** Crée ou met à jour une fiche. Le rendu se dépose à part. */
export async function enregistrerDecor(raw: unknown): Promise<Resultat> {
  await admin();
  const parsed = fiche.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Fiche invalide.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { id, ...row } = parsed.data;
  if (id) {
    const { error } = await client.from('set_catalog').update(row).eq('id', id);
    if (error) return { ok: false, message: messageErreur(error) };
  } else {
    /* En fin de liste : l'ordre existant a été choisi, on ne le bouscule pas. */
    const { data: dernier } = await client
      .from('set_catalog')
      .select('position')
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await client.from('set_catalog').insert({ ...row, position: (dernier?.position ?? 0) + 1 });
    if (error) return { ok: false, message: messageErreur(error) };
  }
  rafraichir();
  return { ok: true };
}

function messageErreur(e: { code?: string; message: string }): string {
  if (e.code === '23505') return 'Cet identifiant est déjà pris par une autre fiche.';
  if (e.code === '23514') return 'Valeur refusée par la base : décor inconnu du moteur, ou catégorie hors liste.';
  return 'Enregistrement refusé : ' + e.message;
}

/* ------------------------------------------------------------------ */
/*  Le rendu 9:16                                                      */
/* ------------------------------------------------------------------ */

/**
 * Dépose (ou remplace) le rendu d'un décor.
 *
 * Mêmes vérifications sur les OCTETS que pour les personnages, mais au
 * format de la VIDÉO (9:16) : c'est ce cadre-là que verra l'utilisateur
 * derrière ses personnages. Une image recadrée en portrait lui mentirait sur
 * ce qu'il choisit.
 */
export async function deposerRendu(id: string, form: FormData): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  const fichier = form.get('image');
  if (!(fichier instanceof File) || fichier.size === 0) return { ok: false, message: 'Choisis un fichier.' };
  if (isFixtureMode()) return APERCU;

  const octets = new Uint8Array(await fichier.arrayBuffer());
  const d = controler(octets, fichier.size, REGLES_DECOR);
  if (!d.ok) return d;

  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };
  const { data: decor } = await client.from('set_catalog').select('slug').eq('id', id).maybeSingle();
  if (!decor) return { ok: false, message: 'Fiche introuvable.' };

  /* Le nom du fichier porte le slug : redéposer REMPLACE au lieu d'empiler
     douze versions dans le bucket. Le changement de format change
     l'extension, donc on nettoie les anciennes. */
  const chemin = `decors/${decor.slug}.${d.format === 'jpeg' ? 'jpg' : d.format}`;
  const envoi = await client.storage.from('catalogue').upload(chemin, octets, {
    contentType: TYPE_MIME[d.format]!,
    upsert: true,
    cacheControl: '604800',
  });
  if (envoi.error) return { ok: false, message: 'Dépôt refusé : ' + envoi.error.message };

  await client.storage
    .from('catalogue')
    .remove(['webp', 'png', 'jpg'].filter((e) => !chemin.endsWith('.' + e)).map((e) => `decors/${decor.slug}.${e}`));

  const { error } = await client.from('set_catalog').update({ image_path: `catalogue/${chemin}` }).eq('id', id);
  if (error) return { ok: false, message: 'Enregistrement refusé : ' + error.message };

  rafraichir();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  Publier, ordonner, supprimer                                       */
/* ------------------------------------------------------------------ */

export async function basculerDecorActif(id: string, active: boolean): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };
  const { error } = await client.from('set_catalog').update({ active }).eq('id', id);
  if (error) {
    return {
      ok: false,
      message:
        error.code === '23514'
          ? 'Dépose d’abord son rendu : une fiche sans image ne peut pas être publiée.'
          : 'Refusé : ' + error.message,
    };
  }
  rafraichir();
  return { ok: true };
}

/**
 * Monte ou descend une fiche d'un cran. Même échange de positions que pour
 * les personnages : deux écritures plutôt qu'une renumérotation, pour qu'une
 * interruption laisse au pire deux fiches à égalité — que `created_at`
 * départage — et non la moitié de la liste en désordre.
 */
export async function deplacerDecor(id: string, sens: 'haut' | 'bas'): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { data: toutes } = await client.from('set_catalog').select('id, position').order('position').order('created_at');
  if (!toutes?.length) return { ok: false, message: 'Fiche introuvable.' };

  const i = toutes.findIndex((d) => d.id === id);
  const j = sens === 'haut' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= toutes.length) return { ok: true }; // déjà en bout de liste

  const a = toutes[i]!;
  const b = toutes[j]!;
  const posA = a.position === b.position ? (sens === 'haut' ? b.position - 1 : b.position + 1) : b.position;
  await client.from('set_catalog').update({ position: posA }).eq('id', a.id);
  if (a.position !== b.position) {
    await client.from('set_catalog').update({ position: a.position }).eq('id', b.id);
  }
  rafraichir();
  return { ok: true };
}

/**
 * Supprime une fiche.
 *
 * Les histoires déjà tournées dans ce décor ne changent pas : la clé
 * étrangère est en `on delete set null`, et c'est `projects.set_default` —
 * la clé du moteur — qui commande le rendu. Une fiche qui disparaît enlève
 * une proposition, pas une vidéo.
 */
export async function supprimerDecor(id: string): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { data: decor } = await client.from('set_catalog').select('slug').eq('id', id).maybeSingle();
  const { error } = await client.from('set_catalog').delete().eq('id', id);
  if (error) return { ok: false, message: 'Suppression refusée : ' + error.message };
  if (decor) {
    await client.storage.from('catalogue').remove(['webp', 'png', 'jpg'].map((e) => `decors/${decor.slug}.${e}`));
  }
  rafraichir();
  return { ok: true };
}
