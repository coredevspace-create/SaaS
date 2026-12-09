import 'server-only';
import { headers } from 'next/headers';

/**
 * Origine du site telle que le visiteur la voit, déduite de la requête.
 *
 * Jamais écrite en dur : les déploiements d'aperçu Vercel servent le même
 * code sous un autre domaine, et un lien d'affiliation qui pointerait vers
 * la production depuis un aperçu serait intestable.
 */
export async function origine(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'storybloc.fr';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}
