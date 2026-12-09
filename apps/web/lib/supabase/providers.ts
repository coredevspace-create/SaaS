import 'server-only';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from './env';

/**
 * Le fournisseur OAuth demandé est-il activé sur le projet Supabase ?
 *
 * `/auth/v1/settings` est un point public de GoTrue qui liste les
 * fournisseurs externes actifs. On le lit pour GRISER le bouton Google tant
 * que le propriétaire n'a pas fini de brancher le provider : sans ça,
 * `signInWithOAuth` envoie le visiteur sur une page Supabase qui affiche
 * « Unsupported provider: provider is not enabled » en JSON brut.
 *
 * En cas de doute (réseau coupé, réponse inattendue) on répond VRAI : mieux
 * vaut un bouton qui mène à un message d'erreur traduit qu'un bouton grisé
 * alors que Google marche.
 *
 * Mis en cache 60 secondes : assez pour ne pas interroger Supabase à chaque
 * affichage, assez court pour que le bouton s'active tout seul dans la
 * minute qui suit la fin de la configuration, sans redéploiement.
 */
export async function isProviderEnabled(provider: 'google'): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const reponse = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (!reponse.ok) return true;
    const reglages = (await reponse.json()) as { external?: Record<string, boolean> };
    const valeur = reglages.external?.[provider];
    return typeof valeur === 'boolean' ? valeur : true;
  } catch {
    return true;
  }
}
