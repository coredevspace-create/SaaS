/**
 * Offres et crédits — source unique, copiée du §9 du cahier des charges.
 * Utilisée par la landing (tarifs) ET par la page Abonnement : un prix ne doit
 * exister qu'à un seul endroit.
 *
 * ÉCHELLE DES CRÉDITS — changée le 10/12/2026.
 *
 * Un bloc de 30 s de vidéo coûte 100 crédits, là où il en coûtait 1. Rien
 * n'a changé de valeur : toutes les quantités stockées et configurées ont
 * été multipliées par 100 d'un coup (migration 20261210000002 pour la base,
 * ce fichier pour les offres), et aucun multiplicateur d'affichage n'existe
 * nulle part. Un solde de 14 crédits est devenu 1 400 crédits, une vidéo de
 * 60 s coûte 200 crédits au lieu de 2.
 *
 * Pourquoi : « 2 crédits » pour une vidéo laissait croire qu'il ne restait
 * presque rien, et interdisait tout tarif plus fin qu'une demi-vidéo. Avec
 * 100 crédits par bloc, il reste de la place pour facturer un jour la
 * seconde, une option ou une régénération sans toucher à l'échelle.
 *
 * L'ARRONDI RESTE AU BLOC DE 30 s, volontairement : `creditsFor` arrondit le
 * nombre de blocs au supérieur PUIS multiplie par 100. C'est ce qui garantit
 * que le passage à la nouvelle échelle n'a changé aucun prix — une vidéo de
 * 45 s coûtait 2 crédits, elle coûte 200, et non 150.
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
    credits: 2000,
    videos60: 10,
    tagline: 'Pour poster régulièrement',
    features: [{ label: '1080p, sans filigrane' }, { label: '3 personnages récurrents' }],
  },
  {
    id: 'createur',
    name: 'Créateur',
    monthly: 34.99,
    credits: 6000,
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
     * 10 000 crédits (50 vidéos de 60 s), et non 16 000.
     *
     * À 54,99 € avec 16 000 crédits, un client qui consomme tout rend 80
     * vidéos de 60 s. Au coût haut du §11 (0,70 € la vidéo) cela ferait 56 €
     * de coût pour 54,99 € encaissés : marge négative sur le meilleur client,
     * avant même les frais Stripe et les coûts fixes. À 10 000 crédits, soit
     * 50 vidéos, le pire cas tombe à 35 € et la marge reste positive.
     *
     * À revoir dès que le banc de rendu distribué aura donné le vrai coût :
     * si le rendu tombe sous 0,10 €, les 16 000 crédits redeviennent tenables.
     */
    credits: 10000,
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

/** L'unité facturée : un bloc de 30 secondes de vidéo rendue. */
export const SECONDS_PER_BLOCK = 30;
/** Ce que coûte un bloc de 30 s. Voir l'en-tête : échelle ×100. */
export const CREDITS_PER_BLOCK = 100;
/** Le mode qualité max (Opus) consomme 1,5 bloc par tranche de 30 s (§11). */
export const QUALITY_MULTIPLIER = 1.5;

/**
 * Coût d'une vidéo, en crédits. Même formule que la fonction SQL
 * `credits_for_project` : ceil(durée / 30 × multiplicateur) × 100.
 *
 * L'arrondi porte sur les BLOCS, pas sur les crédits : voir l'en-tête.
 */
export function creditsFor(durationS: number, quality = false): number {
  return blocksFor(durationS, quality) * CREDITS_PER_BLOCK;
}

/** Nombre de blocs de 30 s facturés. Exporté pour les tests et les textes. */
export function blocksFor(durationS: number, quality = false): number {
  return Math.ceil((durationS / SECONDS_PER_BLOCK) * (quality ? QUALITY_MULTIPLIER : 1));
}

/**
 * Combien de vidéos de 60 s un solde permet encore. Sert à écrire
 * l'équivalent concret affiché à côté de chaque solde et de chaque coût —
 * « 4 000 crédits · environ 20 vidéos de 60 s » —, pour qu'un nombre de
 * crédits veuille dire quelque chose.
 */
export const videos60For = (credits: number) => Math.floor(credits / creditsFor(60));

/** « 4 000 », « 200 ». Un nombre de crédits n'est jamais affiché brut. */
export const formatCredits = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

/**
 * Régénérations de scène offertes par projet.
 *
 * La vraie barrière est en base — `check (regenerations between 0 and 5)` et
 * le `where regenerations < 5` de `request_scene_regeneration`. Cette
 * constante n'existe que pour l'AFFICHER (tarifs, FAQ, conditions de vente)
 * sans recopier le chiffre à la main dans chaque texte.
 */
export const REGENERATIONS_OFFERTES = 5;

/**
 * Seuil sous lequel le solde passe en alerte : 400 crédits, soit deux vidéos
 * de 60 s. Même valeur qu'avant l'échelle ×100 (c'était 4).
 */
export const LOW_CREDITS = 400;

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

