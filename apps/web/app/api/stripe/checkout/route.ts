import { checkoutIn } from '@/lib/api/contracts';
import { fail, notImplemented, parseBody } from '@/lib/api/respond';
import { getViewer } from '@/lib/data/viewer';
import { PAY_AGE, ageOn } from '@/lib/age';
import { stripeConfig } from '@/lib/stripe';

/**
 * Crée une session Stripe Checkout (abonnement ou pack). STUB typé : renvoie
 * une erreur explicite tant que Stripe n'est pas configuré, et 501 ensuite
 * tant que l'appel et les webhooks (§9) ne sont pas écrits.
 */
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return fail(401, { error: 'unauthorized', message: 'connexion requise' });
  const body = await parseBody(req, checkoutIn);
  if (!body.ok) return body.res;
  if (!viewer.birthDate || ageOn(viewer.birthDate) < PAY_AGE) {
    return fail(403, { error: 'forbidden', message: 'Le paiement est réservé aux personnes majeures.' });
  }
  if (!stripeConfig()) {
    return fail(501, {
      error: 'not_configured',
      message: 'Le paiement n’est pas encore disponible : Stripe n’est pas configuré sur ce serveur.',
      needs: 'STRIPE_SECRET_KEY et STRIPE_PRICE_* dans .env.local',
    });
  }
  return notImplemented('La création de session Checkout n’est pas encore écrite.', 'appel Stripe Checkout + webhook /api/stripe/webhook (stripe_events, credit_ledger)');
}
