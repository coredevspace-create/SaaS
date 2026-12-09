import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isFixtureEmpty, isFixtureMode } from '@/lib/supabase/env';
import { signedUrl } from '@/lib/storage';
import * as F from './fixtures';
import type { Fiche, Historique } from '@/lib/characters/types';

/* Les formes sont dans lib/characters/types.ts : l'écran en a besoin, et il
   est client. Les URL signées, elles, sont calculées ICI — le bucket est
   privé et un composant client ne doit jamais voir un chemin de Storage. */
export type { Fiche, Historique };

/**
 * Les fiches de l'utilisateur.
 *
 * Trois lectures, pas une : les personnages (RLS `characters_own`), les
 * liens vers les projets (RLS `project_characters_own`), et les titres des
 * projets. On ne demande PAS une jointure imbriquée à PostgREST ici : le
 * lien passe par une politique qui interroge `projects`, et une jointure
 * imbriquée aurait rendu l'erreur illisible le jour où la politique change.
 */
export async function listerFiches(): Promise<Fiche[]> {
  if (isFixtureEmpty()) return [];
  if (isFixtureMode()) {
    return F.FIXTURE_CHARACTERS.map((row, i) => ({
      row,
      image: null,
      /* En aperçu, le premier personnage est utilisé par un projet d'exemple :
         c'est le seul moyen de montrer à quoi ressemble la ligne « apparaît
         dans ». Les autres n'ont rien, ce qui est l'état d'un personnage
         jamais utilisé. */
      histoires:
        i === 0 && F.FIXTURE_PROJECTS[0]
          ? [{ id: F.FIXTURE_PROJECTS[0].id, titre: F.FIXTURE_PROJECTS[0].title ?? F.FIXTURE_PROJECTS[0].idea }]
          : [],
    }));
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase.from('characters').select('*').order('created_at');
  if (error) throw new Error('personnages illisibles : ' + error.message);
  if (!rows.length) return [];

  const { data: liens } = await supabase
    .from('project_characters')
    .select('project_id, character_id')
    .in('character_id', rows.map((r) => r.id));

  const projectIds = [...new Set((liens ?? []).map((l) => l.project_id))];
  const { data: projets } = projectIds.length
    ? await supabase.from('projects').select('id, title, idea, created_at').in('id', projectIds).order('created_at', { ascending: false })
    : { data: [] as { id: string; title: string | null; idea: string; created_at: string }[] };

  /* Un projet sans titre n'est pas rare : le titre est posé par le script, et
     un brouillon n'en a pas encore. On retombe sur l'idée tronquée plutôt que
     d'afficher « Sans titre », qui n'aide personne à reconnaître sa vidéo. */
  const titre = (p: { title: string | null; idea: string }) =>
    p.title?.trim() || (p.idea.length > 48 ? p.idea.slice(0, 48).trimEnd() + '…' : p.idea);
  const parProjet = new Map((projets ?? []).map((p) => [p.id, titre(p)]));
  const ordre = new Map((projets ?? []).map((p, i) => [p.id, i]));

  const images = await Promise.all(rows.map((r) => signedUrl(r.image_path)));

  return rows.map((row, i) => ({
    row,
    image: images[i] ?? null,
    histoires: (liens ?? [])
      .filter((l) => l.character_id === row.id && parProjet.has(l.project_id))
      .sort((a, b) => (ordre.get(a.project_id) ?? 0) - (ordre.get(b.project_id) ?? 0))
      .map((l) => ({ id: l.project_id, titre: parProjet.get(l.project_id)! })),
  }));
}

/**
 * L'historique des images d'un personnage, les plus récentes d'abord, avec
 * leurs URL signées. Sert au retour en arrière après une retouche ratée :
 * chaque image a été payée, aucune n'est jetée.
 */
export async function listerImages(characterId: string): Promise<Historique[]> {
  if (isFixtureMode()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('character_images')
    .select('*')
    .eq('character_id', characterId)
    .order('created_at', { ascending: false })
    .limit(12);
  if (error || !data) return [];
  const urls = await Promise.all(data.map((r) => signedUrl(r.path)));
  return data.map((row, i) => ({ row, url: urls[i] ?? null }));
}
