/**
 * Destination après connexion. N'accepte qu'un chemin interne : `//exemple.com`
 * ou `https://…` ouvriraient une redirection vers un site tiers.
 */
export function safeNext(next: string | null | undefined, fallback = '/app'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
