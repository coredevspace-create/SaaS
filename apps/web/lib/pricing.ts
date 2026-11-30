/**
 * Offres et crédits — source unique, copiée du §9 du cahier des charges.
 * Utilisée par la landing (tarifs) ET par la page Abonnement : un prix ne doit
 * exister qu'à un seul endroit.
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
  /** L'essai ne se renouvelle pas. */
  oneTime?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Essai',
    monthly: 0,
    credits: 1,
    videos60: 0,
    oneTime: true,
    tagline: '1 vidéo de 30 s pour tester',
    features: [{ label: '1 vidéo de 30 s' }, { label: 'Avec filigrane' }, { label: '720p' }],
  },
  {
    id: 'starter',
    name: 'Starter',
    monthly: 19,
    credits: 20,
    videos60: 10,
    tagline: 'Pour poster régulièrement',
    features: [{ label: '1080p, sans filigrane' }, { label: '3 personnages récurrents' }],
  },
  {
    id: 'createur',
    name: 'Créateur',
    monthly: 39,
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
    monthly: 79,
    credits: 160,
    videos60: 80,
    tagline: 'Plusieurs vidéos par jour',
    features: [
      { label: 'Tout Créateur' },
      { label: 'Mode qualité max' },
      { label: 'Génération par lot', soon: true },
      { label: 'Support prioritaire' },
    ],
  },
];

export const PACK = {
  name: 'Pack ponctuel',
  price: 15,
  credits: 20,
  videos60: 10,
  validityMonths: 6,
} as const;

/** Abonnement annuel : 2 mois offerts. */
export const ANNUAL_MONTHS_PAID = 10;
export const annualPrice = (p: Plan) => p.monthly * ANNUAL_MONTHS_PAID;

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

/** Seuil sous lequel le solde passe en alerte. */
export const LOW_CREDITS = 4;

export const formatEuros = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export const planById = (id: string | null | undefined) => PLANS.find((p) => p.id === id) ?? PLANS[0]!;

/**
 * Personnages récurrents par offre (§9 : 3 pour Starter, illimités à partir
 * de Créateur). L'essai n'est pas précisé au §9 : 1 retenu (« Moi »), à
 * valider. Contrôlé côté serveur à l'écriture ; la base ne l'impose pas.
 */
export const CHARACTER_LIMIT: Record<PlanId, number> = { free: 1, starter: 3, createur: Infinity, pro: Infinity };
