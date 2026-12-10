import 'server-only';
import { RENDERED_SETS, SET_INFO, type Set as EngineSet } from '@storybloc/shared';
import { createClient } from '@/lib/supabase/server';
import { isFixtureEmpty, isFixtureMode } from '@/lib/supabase/env';
import { urlPublique } from '@/lib/storage-public';
import type { SetCatalogRow } from '@/lib/supabase/types';
import type { CategorieDecor, Decor, DecorAdministre } from '@/lib/catalogue/types';
import * as F from '@/lib/data/fixtures';

export type { Decor, DecorAdministre } from '@/lib/catalogue/types';

/**
 * La bibliothèque de décors.
 *
 * DEUX SOURCES, UNE SEULE AUTORITÉ. Ce que le moteur sait dessiner est écrit
 * dans packages/shared/src/catalog.ts (SETS, SET_INFO.rendered) et nulle part
 * ailleurs. La table `set_catalog` ne fait qu'habiller ces décors d'un nom,
 * d'une catégorie et d'une image 9:16. Une fiche ne peut donc pas inventer un
 * décor : au pire, elle en présente un que le moteur ne dessine pas encore, et
 * `listerDecors` la laisse alors de côté.
 *
 * C'est la différence avec les personnages : là-bas, le catalogue PORTE les
 * réglages 3D. Ici, il ne porte que la présentation.
 */
const enDecor = (r: SetCatalogRow): Decor => ({
  id: r.id,
  slug: r.slug,
  nom: r.name,
  set: r.engine_set,
  categorie: r.category,
  legende: r.blurb,
  image: urlPublique(r.image_path),
});

/** Le moteur dessine-t-il ce décor aujourd'hui ? */
const dessine = (set: string) => (RENDERED_SETS as readonly string[]).includes(set);

/**
 * Les décors PROPOSABLES : fiche active, et décor que le moteur dessine.
 *
 * Les deux conditions, pas une. Une fiche active sur un décor non rendu
 * promettrait une image que le rendu ne tiendra pas ; un décor rendu sans
 * fiche n'a ni nom montrable ni vignette. Renvoie une liste vide, et non une
 * erreur, tant que rien n'est prêt : l'écran dit alors « les décors arrivent
 * bientôt », ce qui est la vérité.
 */
export async function listerDecors(): Promise<Decor[]> {
  if (isFixtureEmpty()) return [];
  if (isFixtureMode()) {
    return F.FIXTURE_DECORS.filter((r) => r.active && dessine(r.engine_set)).map(enDecor);
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('set_catalog')
    .select('*')
    .eq('active', true)
    .order('position')
    .order('created_at');
  if (error || !data) return [];
  return data.filter((r) => dessine(r.engine_set)).map(enDecor);
}

/**
 * Une fiche par son identifiant, active uniquement.
 *
 * Sert à la création d'un projet : on relit la fiche côté serveur pour en
 * tirer la clé moteur, au lieu de faire confiance à celle que le navigateur
 * renvoie. Sinon, poster `set_default: "beach_day"` suffirait à contourner le
 * catalogue fermé.
 */
export async function decorActif(id: string): Promise<Decor | null> {
  if (isFixtureMode()) {
    const r = F.FIXTURE_DECORS.find((d) => d.id === id && d.active);
    return r && dessine(r.engine_set) ? enDecor(r) : null;
  }
  const supabase = await createClient();
  const { data } = await supabase.from('set_catalog').select('*').eq('id', id).eq('active', true).maybeSingle();
  return data && dessine(data.engine_set) ? enDecor(data) : null;
}

/**
 * Tout le catalogue, inactives comprises, avec le nombre d'histoires par
 * fiche. Réservé à l'administration (RLS + `set_catalog_usage`).
 *
 * Le comptage vient d'UNE fonction agrégée, pas d'une requête par ligne : la
 * RLS de `projects` empêcherait de toute façon l'administrateur de compter
 * les projets des autres sans elle.
 */
export async function listerDecorsAdmin(): Promise<DecorAdministre[]> {
  const complet = (r: SetCatalogRow, histoires: number): DecorAdministre => ({
    ...enDecor(r),
    active: r.active,
    position: r.position,
    imagePath: r.image_path,
    modifieLe: r.updated_at,
    dessine: dessine(r.engine_set),
    histoires,
  });

  if (isFixtureMode()) {
    /* Le compte vient des projets d'aperçu eux-mêmes, et non d'un nombre
       écrit à la main : un chiffre inventé dans un écran d'administration
       est exactement ce qu'on ne veut pas y voir, fût-ce en aperçu. */
    const compte = (id: string) => F.FIXTURE_PROJECTS.filter((p) => p.set_catalog_id === id).length;
    return F.FIXTURE_DECORS.map((r) => complet(r, compte(r.id)));
  }
  const supabase = await createClient();
  const [fiches, usage] = await Promise.all([
    supabase.from('set_catalog').select('*').order('position').order('created_at'),
    supabase.rpc('set_catalog_usage'),
  ]);
  if (fiches.error || !fiches.data) return [];
  const compte = new Map((usage.data ?? []).map((u) => [u.set_catalog_id, Number(u.stories)]));
  return fiches.data.map((r) => complet(r, compte.get(r.id) ?? 0));
}

/**
 * Les décors que le moteur dessine mais qui n'ont pas encore de fiche.
 *
 * L'administration les affiche pour qu'on ne découvre pas six mois plus tard
 * qu'un décor livré n'est proposé nulle part faute de fiche.
 */
export function decorsSansFiche(fiches: readonly DecorAdministre[]): { set: EngineSet; label: string }[] {
  const couverts = new global.Set(fiches.map((f) => f.set));
  return RENDERED_SETS.filter((s) => !couverts.has(s)).map((s) => ({ set: s, label: SET_INFO[s].label }));
}

/** Les catégories réellement présentes, dans l'ordre du catalogue. */
export function categoriesPresentes(decors: readonly Decor[]): CategorieDecor[] {
  const vues: CategorieDecor[] = [];
  for (const d of decors) if (!vues.includes(d.categorie)) vues.push(d.categorie);
  return vues;
}
