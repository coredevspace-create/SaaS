import type { Metadata } from 'next';
import { Paywall } from '@/components/start/paywall';
import { getViewer } from '@/lib/data/viewer';

export const metadata: Metadata = { title: 'Choisis ton offre · Storybloc', robots: { index: false, follow: false } };

export default async function OffrePage() {
  // Lu côté serveur : le bouton mène à la connexion ou au Checkout selon
  // l'état réel, pas selon une supposition du client.
  const viewer = await getViewer();
  return <Paywall signedIn={Boolean(viewer)} />;
}
