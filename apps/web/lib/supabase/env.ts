/** Configuration Supabase publique. Seules ces deux valeurs atteignent le navigateur. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const isSupabaseConfigured = () => Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/**
 * Mode aperçu : sans projet Supabase, `STORYBLOC_FIXTURES=1` affiche l'app avec
 * des données d'exemple, bandeau à l'appui. Il ne s'active JAMAIS quand
 * Supabase est configuré, et jamais sans la variable explicite.
 * Variable serveur uniquement : le navigateur ne peut pas l'allumer.
 */
export const isFixtureMode = () => process.env.STORYBLOC_FIXTURES === '1' && !isSupabaseConfigured();

/** Aperçu sans aucune donnée (STORYBLOC_FIXTURES_EMPTY=1) : sert à vérifier les états vides. */
export const isFixtureEmpty = () => isFixtureMode() && process.env.STORYBLOC_FIXTURES_EMPTY === '1';

/**
 * Aperçu en client ordinaire (STORYBLOC_FIXTURES_CLIENT=1).
 *
 * Le compte d'aperçu est administrateur par défaut, pour qu'on puisse voir
 * l'espace d'administration sans backend. Depuis que l'admin a des crédits
 * illimités, ça cache l'affichage normal du solde : cette variable rend le
 * compte d'aperçu ordinaire, le temps d'une capture ou d'une relecture. Elle
 * ne donne aucun droit — elle en retire.
 */
export const isFixtureClient = () => isFixtureMode() && process.env.STORYBLOC_FIXTURES_CLIENT === '1';
