import 'server-only';

/** Stripe est « configuré » quand la clé secrète ET les prix existent. */
export function stripeConfig() {
  const key = process.env.STRIPE_SECRET_KEY;
  const prices = {
    starter: process.env.STRIPE_PRICE_STARTER,
    createur: process.env.STRIPE_PRICE_CREATEUR,
    pro: process.env.STRIPE_PRICE_PRO,
    pack: process.env.STRIPE_PRICE_PACK,
  };
  return key && Object.values(prices).every(Boolean) ? { key, prices: prices as Record<keyof typeof prices, string> } : null;
}
