import { fail, notImplemented } from '@/lib/api/respond';
import { getViewer } from '@/lib/data/viewer';
import { stripeConfig } from '@/lib/stripe';

/** Ouvre le portail client Stripe. STUB typé, même logique que checkout. */
export async function POST() {
  const viewer = await getViewer();
  if (!viewer) return fail(401, { error: 'unauthorized', message: 'connexion requise' });
  if (!stripeConfig()) {
    return fail(501, {
      error: 'not_configured',
      message: 'Le portail de facturation n’est pas encore disponible : Stripe n’est pas configuré sur ce serveur.',
      needs: 'STRIPE_SECRET_KEY dans .env.local',
    });
  }
  return notImplemented('L’ouverture du portail Stripe n’est pas encore écrite.', 'appel billing_portal.sessions avec profiles.stripe_customer_id');
}
