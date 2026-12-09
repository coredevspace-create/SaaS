import { SUPABASE_URL } from '@/lib/supabase/env';

/**
 * URL d'un fichier déposé dans un bucket PUBLIC.
 *
 * Deux buckets sont publics, et c'est un choix documenté dans leurs
 * migrations : `voice-samples` et `catalogue`. Dans les deux cas le contenu
 * est le même pour tout le monde, affiché par douzaines sur un écran, et ne
 * contient rien de personnel. Les signer reviendrait à régénérer douze URL à
 * chaque chargement, sans qu'aucun navigateur puisse rien mettre en cache.
 *
 * Même convention « bucket/chemin » que `signedUrl`. Ce module n'est PAS
 * marqué server-only : il ne lit qu'une variable NEXT_PUBLIC_, et une grille
 * de sélection côté client doit pouvoir s'en servir.
 */
export function urlPublique(ref: string | null): string | null {
  if (!ref) return null;
  /* Une URL complète, ou un chemin local du mode aperçu, passent tels quels. */
  if (/^https?:\/\//.test(ref) || ref.startsWith('/')) return ref;
  if (!SUPABASE_URL) return null;
  const [bucket, ...reste] = ref.split('/');
  if (!bucket || !reste.length) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${reste.map(encodeURIComponent).join('/')}`;
}
