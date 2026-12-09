import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isFixtureEmpty, isFixtureMode } from '@/lib/supabase/env';
import { urlPublique } from '@/lib/storage-public';
import type { CharacterCatalogRow } from '@/lib/supabase/types';
import type { Modele, ModeleAdministre, Reglages } from '@/lib/catalogue/types';
import * as F from '@/lib/data/fixtures';

export type { Modele, ModeleAdministre } from '@/lib/catalogue/types';

/**
 * Le catalogue de personnages.
 *
 * Les réglages 3D sont lus tels quels dans la colonne `style`, SANS être
 * revalidés à chaque lecture : ils ont été validés à l'écriture, par
 * l'administration, et une entrée du catalogue est écrite une fois pour être
 * lue des milliers de fois. En revanche la forme est typée ici, pour que le
 * reste du code ne manipule pas un `jsonb` anonyme.
 */
const enModele = (r: CharacterCatalogRow): Modele => ({
  id: r.id,
  slug: r.slug,
  nom: r.name,
  genre: r.gender,
  age: r.age_bracket,
  image: urlPublique(r.image_path),
  reglages: r.style as Reglages,
  voix: r.voice,
});

/**
 * Les modèles ACTIFS, dans l'ordre choisi par l'administration.
 *
 * Renvoie une liste vide, et non une erreur, tant que le catalogue n'est pas
 * rempli : l'écran affiche alors « les personnages arrivent bientôt », ce qui
 * est la vérité au moment où j'écris ces lignes.
 */
export async function listerModeles(): Promise<Modele[]> {
  if (isFixtureEmpty()) return [];
  if (isFixtureMode()) return F.FIXTURE_CATALOG.filter((r) => r.active).map(enModele);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('character_catalog')
    .select('*')
    .eq('active', true)
    .order('position')
    .order('created_at');
  if (error || !data) return [];
  return data.map(enModele);
}

/** Tout le catalogue, inactives comprises. Réservé à l'administration (RLS). */
export async function listerModelesAdmin(): Promise<ModeleAdministre[]> {
  if (isFixtureMode()) {
    return F.FIXTURE_CATALOG.map((r) => ({
      ...enModele(r),
      active: r.active,
      position: r.position,
      imagePath: r.image_path,
      modifieLe: r.updated_at,
    }));
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('character_catalog')
    .select('*')
    .order('position')
    .order('created_at');
  if (error || !data) return [];
  return data.map((r) => ({
    ...enModele(r),
    active: r.active,
    position: r.position,
    imagePath: r.image_path,
    modifieLe: r.updated_at,
  }));
}

/**
 * Un modèle par son identifiant, actif uniquement.
 *
 * Sert à la création d'un personnage : on relit le modèle côté serveur pour
 * en tirer les réglages, au lieu de faire confiance à ceux que le navigateur
 * renvoie. Un navigateur qui poste des réglages 3D arbitraires contournerait
 * tout l'intérêt d'un catalogue tenu à la main.
 */
export async function modeleActif(id: string): Promise<Modele | null> {
  if (isFixtureMode()) {
    const r = F.FIXTURE_CATALOG.find((m) => m.id === id && m.active);
    return r ? enModele(r) : null;
  }
  const supabase = await createClient();
  const { data } = await supabase.from('character_catalog').select('*').eq('id', id).eq('active', true).maybeSingle();
  return data ? enModele(data) : null;
}
