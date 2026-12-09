import 'server-only';

/**
 * Stripe est « configuré » quand la clé secrète ET les prix des trois offres
 * existent. Le pack ponctuel n'est plus vendu : exiger son prix ici
 * empêcherait Stripe d'être considéré comme configuré, pour un produit qui
 * n'a plus d'écran.
 */
export function stripeConfig() {
  const key = process.env.STRIPE_SECRET_KEY;
  const prices = {
    starter: process.env.STRIPE_PRICE_STARTER,
    createur: process.env.STRIPE_PRICE_CREATEUR,
    pro: process.env.STRIPE_PRICE_PRO,
  };
  return key && Object.values(prices).every(Boolean) ? { key, prices: prices as Record<keyof typeof prices, string> } : null;
}
