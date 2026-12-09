/**
 * Offres et crédits — source unique, copiée du §9 du cahier des charges.
 * Utilisée par la landing (tarifs) ET par la page Abonnement : un prix ne doit
 * exister qu'à un seul endroit.
 */

/**
 * `free` reste une valeur de l'énumération `plan_tier` en base : un compte
 * sans abonnement est `free`. Ce n'est simplement plus une OFFRE — elle n'est
 * ni affichée ni vendue, et ne figure donc pas dans PLANS.
 */
export type PlanId = 'free' | 'starter' | 'createur' | 'pro';

export interface Plan {
  /** Valeur de l'énumération `plan_tier` en base. */
  id: PlanId;
  name: string;
  /** Prix TTC mensuel, en euros. */
  monthly: number;
  /** Crédits rechargés chaque mois (pour l'essai : une seule fois). */
  credits: number;
  /** Équivalent en vidéos de 60 s. */
  videos60: number;
  tagline: string;
  features: { label: string; soon?: boolean }[];
  recommended?: boolean;
}

/** Les trois offres vendues. Voir PlanId pour le cas de `free`. */
export const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    monthly: 17.99,
    credits: 20,
    videos60: 10,
    tagline: 'Pour poster régulièrement',
    features: [{ label: '1080p, sans filigrane' }, { label: '3 personnages récurrents' }],
  },
  {
    id: 'createur',
    name: 'Créateur',
    monthly: 34.99,
    credits: 60,
    videos60: 30,
    recommended: true,
    tagline: 'Une vidéo par jour',
    features: [
      { label: 'Tout Starter' },
      { label: 'Personnages illimités' },
      { label: 'Musique de fond', soon: true },
      { label: 'File de rendu prioritaire' },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthly: 54.99,
    /**
     * 100 crédits, et non 160.
     *
     * À 54,99 € avec 160 crédits, un client qui consomme tout rend 80 vidéos
     * de 60 s. Au coût haut du §11 (0,70 € la vidéo) cela ferait 56 € de coût
     * pour 54,99 € encaissés : marge négative sur le meilleur client, avant
     * même les frais Stripe et les coûts fixes. À 100 crédits, soit 50 vidéos,
     * le pire cas tombe à 35 € et la marge reste positive.
     *
     * À revoir dès que le banc de rendu distribué aura donné le vrai coût :
     * si le rendu tombe sous 0,10 €, les 160 crédits redeviennent tenables.
     */
    credits: 100,
    videos60: 50,
    tagline: 'Plusieurs vidéos par jour',
    features: [
      { label: 'Tout Créateur' },
      { label: 'Mode qualité max' },
      { label: 'Génération par lot', soon: true },
      { label: 'Support prioritaire' },
    ],
  },
];

/** Abonnement annuel : 2 mois offerts. */
export const ANNUAL_MONTHS_PAID = 10;
export const annualPrice = (p: Plan) => round2(p.monthly * ANNUAL_MONTHS_PAID);

/** Prix annuel ramené au mois, arrondi au centime — c'est ce qu'on affiche. */
export const annualPerMonth = (p: Plan) => round2((p.monthly * ANNUAL_MONTHS_PAID) / 12);

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/**
 * Prix ramené au jour, pour le paywall. Sur 30 jours : un repère, pas une
 * facturation quotidienne — c'est précisé à l'affichage.
 */
export const perDay = (monthly: number) => round2(monthly / 30);

/**
 * TODO(stripe) — les identifiants de prix Stripe sont à RECRÉER avec ces
 * montants : 17,99 € / 34,99 € / 54,99 €, et leurs équivalents annuels
 * (179,90 € / 349,90 € / 549,90 €). Les anciens prix 19 / 39 / 79 € ne
 * correspondent plus à rien. Les identifiants restent des variables
 * d'environnement, vides tant que les produits n'existent pas.
 */
export const STRIPE_PRICE_IDS = {
  starter: { monthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER ?? '', yearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_YEAR ?? '' },
  createur: { monthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_CREATEUR ?? '', yearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_CREATEUR_YEAR ?? '' },
  pro: { monthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO ?? '', yearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_YEAR ?? '' },
} as const;

/** Les crédits mensuels non utilisés sont reportés un seul mois. */
export const CARRY_OVER_MONTHS = 1;

/** 1 crédit = 30 secondes de vidéo rendue. */
export const SECONDS_PER_CREDIT = 30;
/** Le mode qualité max (Opus) consomme 1,5 crédit par tranche de 30 s (§11). */
export const QUALITY_MULTIPLIER = 1.5;

/**
 * Coût d'une vidéo. Même formule que la fonction SQL `credits_for_project` :
 * ceil(durée / 30 × multiplicateur).
 */
export function creditsFor(durationS: number, quality = false): number {
  return Math.ceil((durationS / SECONDS_PER_CREDIT) * (quality ? QUALITY_MULTIPLIER : 1));
}

/**
 * Régénérations de scène offertes par projet.
 *
 * La vraie barrière est en base — `check (regenerations between 0 and 5)` et
 * le `where regenerations < 5` de `request_scene_regeneration`. Cette
 * constante n'existe que pour l'AFFICHER (tarifs, FAQ, conditions de vente)
 * sans recopier le chiffre à la main dans chaque texte.
 */
export const REGENERATIONS_OFFERTES = 5;

/** Seuil sous lequel le solde passe en alerte. */
export const LOW_CREDITS = 4;

/**
 * Format français : « 17,99 € », « 0 € ». Jamais de prix écrit en dur dans un
 * composant — un montant ne doit exister qu'ici.
 */
export const formatEuros = (n: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: n % 1 ? 2 : 0,
    maximumFractionDigits: n % 1 ? 2 : 0,
  }).format(n);

/**
 * L'offre d'un compte. Un compte `free` — sans abonnement — n'a pas d'offre
 * dans PLANS : la fonction rend `null`, et l'appelant affiche « aucune offre »
 * plutôt que de faire passer Starter pour l'offre en cours.
 */
export const planById = (id: string | null | undefined) => PLANS.find((p) => p.id === id) ?? null;

/**
 * Personnages récurrents par offre (§9 : 3 pour Starter, illimités à partir
 * de Créateur). L'essai n'est pas précisé au §9 : 1 retenu (« Moi »), à
 * valider. Contrôlé côté serveur à l'écriture ; la base ne l'impose pas.
 */
export const CHARACTER_LIMIT: Record<PlanId, number> = { free: 1, starter: 3, createur: Infinity, pro: Infinity };

/**
 * Images de fiche générées par jour et par compte.
 *
 * PROVISOIRE, et dit comme tel. La grille de crédits de la phase 7 n'est pas
 * encore écrite : en attendant, une image coûte un appel facturé et rien ne
 * l'empêchait d'être relancée en boucle. Ce plafond est une protection de
 * marge, pas un palier commercial — il sera remplacé par un vrai coût en
 * crédits, plafond compris, quand la grille existera.
 *
 * Les valeurs tiennent compte de ce qu'une fiche demande en pratique :
 * une génération, puis deux ou trois retouches. Illimité n'a jamais de sens
 * sur un appel payant.
 */
export const IMAGES_PAR_JOUR: Record<PlanId, number> = { free: 3, starter: 15, createur: 40, pro: 80 };
