'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/data/viewer';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { normaliserHandle } from '@/lib/crm/handles';
import { FIXTURE_PROSPECTS } from '@/lib/data/fixtures';
import type { ProspectStatus } from '@/lib/supabase/types';

/**
 * Import d'abonnements. Comme toutes les actions du CRM, chacune commence par
 * `admin()` : la page peut être ouverte par n'importe qui, c'est ici que la
 * décision est prise.
 *
 * Rien n'est créé par ces fonctions sauf `importer()`, et `importer()` ne crée
 * rien par elle-même : elle appelle upsert_prospects_from_handles(), la seule
 * porte des créations en masse, qui tient l'anti-doublon.
 */
async function admin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) throw new Error('réservé à l’administrateur');
  return viewer;
}

/** Au-delà, c'est une erreur d'appel : la fonction SQL refuse de toute façon. */
const MAX = 5000;

const entreeSchema = z.object({
  handle: z.string().trim().max(300),
  followedAt: z.string().trim().max(40).nullable().optional(),
});

const entreesSchema = z.array(entreeSchema).max(MAX);

export interface Existant {
  handle: string;
  id: string;
  status: ProspectStatus;
  archived: boolean;
}

export type Preparation =
  | { ok: true; nouveaux: { handle: string; followedAt: string | null }[]; existants: Existant[]; illisibles: string[] }
  | { ok: false; message: string };

/**
 * Partage ce qui a été reçu en trois : à créer, déjà présent, illisible.
 *
 * Le « déjà présent » vient de la BASE, pas du navigateur — c'est la seule
 * réponse qui compte, et elle inclut les fiches archivées.
 */
export async function preparer(raw: unknown): Promise<Preparation> {
  await admin();
  const parsed = entreesSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: `Liste invalide (maximum ${MAX} comptes en une fois).` };
  }

  const nouveaux: { handle: string; followedAt: string | null }[] = [];
  const illisibles: string[] = [];
  const vus = new Set<string>();
  for (const e of parsed.data) {
    const handle = normaliserHandle(e.handle);
    if (!handle) {
      if (e.handle) illisibles.push(e.handle);
      continue;
    }
    if (vus.has(handle)) continue;  // doublon interne : fusionné avant affichage
    vus.add(handle);
    nouveaux.push({ handle, followedAt: e.followedAt ?? null });
  }

  const connus = await chercherExistants([...vus]);
  const parHandle = new Map(connus.map((c) => [c.handle, c]));

  return {
    ok: true,
    nouveaux: nouveaux.filter((n) => !parHandle.has(n.handle)),
    existants: nouveaux.flatMap((n) => parHandle.get(n.handle) ?? []),
    illisibles,
  };
}

/** Les fiches déjà en base parmi ces pseudos, archivées comprises. */
async function chercherExistants(handles: string[]): Promise<Existant[]> {
  if (handles.length === 0) return [];
  if (isFixtureMode()) {
    return FIXTURE_PROSPECTS.flatMap((p) => {
      const h = normaliserHandle(p.tiktok_handle);
      return h && handles.includes(h) ? [{ handle: h, id: p.id, status: p.status, archived: p.archived }] : [];
    });
  }

  const supabase = await createClient();
  const out: Existant[] = [];
  // Par paquets : une requête PostgREST avec 5000 valeurs dans l'URL serait
  // refusée bien avant d'arriver.
  for (let i = 0; i < handles.length; i += 300) {
    const { data, error } = await supabase
      .from('prospects')
      .select('id, handle_normalized, status, archived')
      .in('handle_normalized', handles.slice(i, i + 300));
    if (error) throw new Error('Lecture du CRM impossible.');
    for (const r of data ?? []) {
      if (r.handle_normalized) out.push({ handle: r.handle_normalized, id: r.id, status: r.status, archived: r.archived });
    }
  }
  return out;
}

export type Import =
  | { ok: true; created: string[]; existing: string[]; invalid: string[]; ids: string[] }
  | { ok: false; message: string };

/**
 * Crée les fiches. Le décompte rendu est celui de la BASE : si un autre
 * import a inséré le même compte entre l'aperçu et la validation, il arrive
 * ici dans `existing`, et l'écran le dit.
 */
export async function importer(raw: unknown, source: string): Promise<Import> {
  await admin();
  const parsed = entreesSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Liste invalide (maximum ${MAX} comptes en une fois).` };
  if (parsed.data.length === 0) return { ok: false, message: 'Sélectionne au moins un compte.' };

  const src = source === 'bouton' ? 'bouton navigateur' : 'import abonnements';

  if (isFixtureMode()) {
    const handles = parsed.data.flatMap((e) => normaliserHandle(e.handle) ?? []);
    return { ok: true, created: handles, existing: [], invalid: [], ids: [] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('upsert_prospects_from_handles', {
    p_handles: parsed.data.map((e) => e.handle),
    p_source: src,
    p_followed_at: parsed.data.map((e) => e.followedAt ?? null),
  });
  if (error) return { ok: false, message: error.message };

  const r = (data ?? {}) as { created?: string[]; existing?: string[]; invalid?: string[] };
  const created = r.created ?? [];

  // Les identifiants des fiches créées, pour l'enrichissement qui suit.
  let ids: string[] = [];
  if (created.length) {
    const { data: lignes } = await supabase.from('prospects').select('id').in('handle_normalized', created.slice(0, 300));
    ids = (lignes ?? []).map((l) => l.id);
  }

  revalidatePath('/admin/prospection');
  return { ok: true, created, existing: r.existing ?? [], invalid: r.invalid ?? [], ids };
}

/**
 * Les fiches importées qui n'ont pas encore été complétées depuis TikTok.
 * C'est ce qui rend l'enrichissement REPRENABLE : on peut fermer l'onglet et
 * revenir demain, la liste est recalculée depuis la base.
 */
export async function aCompleter(limite = 500): Promise<{ id: string; handle: string }[]> {
  await admin();
  if (isFixtureMode()) {
    return FIXTURE_PROSPECTS.filter((p) => p.fetched_at === null).map((p) => ({ id: p.id, handle: p.tiktok_handle }));
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from('prospects')
    .select('id, tiktok_handle')
    .is('fetched_at', null)
    .eq('archived', false)
    .order('created_at', { ascending: false })
    .limit(Math.min(limite, 1000));
  return (data ?? []).map((p) => ({ id: p.id, handle: p.tiktok_handle }));
}
