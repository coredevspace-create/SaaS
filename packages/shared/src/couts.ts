/**
 * COÛTS SERVEUR — le relevé de prix, et lui seul.
 *
 * Tout ce qu'une vidéo coûte vraiment à produire est chiffré ici : jetons des
 * deux fournisseurs de texte, caractères de synthèse vocale, secondes de
 * processeur du rendu. Le worker s'en sert pour écrire `api_usage` ligne à
 * ligne ; le web s'en sert pour la page « Marge par abonné » et pour
 * docs/economie-credits.md. Un prix ne doit exister qu'à un seul endroit —
 * c'est ici.
 *
 * CE QUI EST DEDANS : uniquement ce que la production nous facture à l'usage.
 * Pas les frais Stripe, pas l'hébergement, pas le temps passé. On calcule donc
 * une MARGE BRUTE, pas un résultat.
 *
 * RELEVÉ : chaque prix porte sa source et la date où elle a été lue. Un prix
 * sans source n'a rien à faire ici ; un modèle absent de la table donne
 * `null`, et le worker écrit alors `cost_eur = 0` plutôt qu'un chiffre
 * inventé.
 */

/** Date du dernier relevé des pages de prix ci-dessous. */
export const RELEVE_LE = '2026-12-10';

/** Les pages lues le {@link RELEVE_LE}. Citées telles quelles dans la doc. */
export const SOURCES = {
  anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing',
  openai: 'https://developers.openai.com/api/docs/pricing',
  elevenlabs: 'https://elevenlabs.io/pricing/api',
  fargate: 'https://aws.amazon.com/fargate/pricing/',
} as const;

/**
 * Taux de change retenu pour convertir les prix affichés en dollars. Ce n'est
 * pas un cours du jour : c'est une convention stable, volontairement prudente,
 * pour que deux relevés successifs restent comparables. La facture fait foi.
 */
export const EUR_PAR_USD = 0.92;

// ------------------------------------------------------------------ jetons

export interface PrixJetons {
  /** Dollars par million de jetons d'entrée. */
  in: number;
  /** Dollars par million de jetons de sortie. */
  out: number;
  /** Dollars par million de jetons lus dans le cache. */
  cacheRead: number;
}

/**
 * Prix par million de jetons, en dollars, contexte court, tarif standard
 * (ni lot, ni mode rapide). Relevé le {@link RELEVE_LE} sur
 * {@link SOURCES.anthropic} et {@link SOURCES.openai}.
 *
 * On ne garde que les modèles que le produit peut réellement appeler. Les
 * identifiants datés (« gpt-6.2-sol-2026-11-04 ») portent le prix de leur
 * alias : {@link prixJetons} retombe sur le préfixe connu le plus long.
 */
export const PRIX_JETONS: Record<string, PrixJetons> = {
  // Anthropic — mise en scène, modération.
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  // Haiku 5.5 au tarif des invites de moins de 100 000 jetons ; les nôtres
  // font quelques milliers de jetons, on ne passera pas le palier.
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
  // OpenAI — intrigue et script.
  'gpt-6.2-astra': { in: 8, out: 40, cacheRead: 0.4 },
  'gpt-6.2-sol': { in: 2, out: 10, cacheRead: 0.1 },
  'gpt-6.1-terra': { in: 1, out: 5, cacheRead: 0.05 },
  'gpt-6-luna': { in: 0.1, out: 0.5, cacheRead: 0.01 },
};

/** Le prix d'un modèle, ou `null` s'il n'est pas au relevé. */
export function prixJetons(modele: string): PrixJetons | null {
  const exact = PRIX_JETONS[modele];
  if (exact) return exact;
  const prefixe = Object.keys(PRIX_JETONS)
    .filter((k) => modele.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return (prefixe ? PRIX_JETONS[prefixe] : null) ?? null;
}

export interface ConsoJetons {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

/**
 * Coût d'un appel, en dollars, ou `null` si le modèle est inconnu.
 *
 * L'écriture du cache est facturée plus cher que l'entrée simple ; le
 * multiplicateur 1,25 est celui d'Anthropic pour un cache de 5 minutes, et on
 * l'applique aussi à OpenAI faute de mieux — c'est une surestimation, donc
 * prudente pour la marge.
 */
export function coutJetonsUsd(modele: string, u: ConsoJetons): number | null {
  const p = prixJetons(modele);
  if (!p) return null;
  const lus = u.cache_read_input_tokens ?? 0;
  const ecrits = u.cache_creation_input_tokens ?? 0;
  return (u.input_tokens * p.in + ecrits * p.in * 1.25 + lus * p.cacheRead + u.output_tokens * p.out) / 1e6;
}

// -------------------------------------------------------------------- voix

/**
 * Dollars par caractère de synthèse, par modèle ElevenLabs. Relevé le
 * {@link RELEVE_LE} sur {@link SOURCES.elevenlabs}, qui donne un prix pour
 * 1 000 caractères — identique sur toutes les offres payantes.
 *
 * CORRECTION DU 10/12/2026 : le worker facturait 0,000165 $ par caractère,
 * soit le double du prix publié. Le chiffre venait d'un relevé plus ancien et
 * n'a jamais été revérifié ; il surestimait le coût de la voix d'un facteur 2.
 */
export const PRIX_VOIX_USD_PAR_CARACTERE: Record<string, number> = {
  eleven_multilingual_v2: 0.08 / 1000,
  eleven_v3: 0.08 / 1000,
  eleven_v4: 0.08 / 1000,
  eleven_turbo_v2_5: 0.04 / 1000,
  eleven_flash_v2_5: 0.04 / 1000,
};

/** Le modèle utilisé en production, et le prix qui s'y applique. */
export const VOIX_MODELE_DEFAUT = 'eleven_multilingual_v2';

/** Coût d'une narration, en dollars, ou `null` si le modèle est inconnu. */
export function coutVoixUsd(modele: string, caracteres: number): number | null {
  const p = PRIX_VOIX_USD_PAR_CARACTERE[modele];
  return p === undefined ? null : caracteres * p;
}

// ------------------------------------------------------------------- rendu

/**
 * AWS Fargate, Linux/X86, à la seconde. Relevé le {@link RELEVE_LE} sur
 * {@link SOURCES.fargate}.
 *
 * ATTENTION : ce sont les tarifs **US East (N. Virginia)**, les seuls que la
 * page affiche en clair. Le tableau par région ne s'affiche pas sans
 * JavaScript, donc le tarif de Paris (eu-west-3) reste À CONFIRMER — il est
 * historiquement un peu plus élevé. Le chiffre ci-dessous est donc un
 * plancher, pas un engagement.
 */
export const FARGATE = {
  usdParVcpuSeconde: 0.000011244,
  usdParGoSeconde: 0.000001235,
  /** Go de mémoire par vCPU : le minimum que Fargate impose. */
  goParVcpu: 2,
  /** « up to a 70% discount » annoncé pour Fargate Spot, non retenu ici. */
  remiseSpot: 0.7,
  region: 'us-east-1',
} as const;

/**
 * Secondes de processeur par image rendue, en 1080×1920, qualité complète
 * (ombres, décor meublé, props glTF).
 *
 * MESURÉ : `packages/renderer/scripts/bench.mjs v2`, 235 images,
 * voir docs/spike-rendu-distribue.md §1.
 */
export const RENDU_CPU_S_PAR_IMAGE = 1.18;

/** Images par seconde du rendu final. */
export const RENDU_FPS = 30;

/** Coût d'une seconde de vidéo rendue, en dollars, hors remise Spot. */
export function coutRenduUsdParSeconde(cpuSParImage = RENDU_CPU_S_PAR_IMAGE): number {
  const vcpuS = cpuSParImage * RENDU_FPS;
  return vcpuS * FARGATE.usdParVcpuSeconde + vcpuS * FARGATE.goParVcpu * FARGATE.usdParGoSeconde;
}

// --------------------------------------------------------- vidéo type 60 s

/**
 * Débit de parole mesuré sur une narration française réelle : 134 caractères
 * pour 7,85 s d'audio (docs/spike-voix.md, 29/11/2026). On suppose la
 * narration continue sur toute la vidéo, ce qui majore le coût de la voix.
 */
export const VOIX_CARACTERES_PAR_SECONDE = 134 / 7.85;

/**
 * BUDGET d'intelligence artificielle par vidéo de 60 s, en euros.
 *
 * Ce n'est PAS une mesure : aucune vidéo complète n'a encore été produite par
 * la chaîne réelle, donc le nombre de jetons d'une intrigue, d'un script,
 * d'une mise en scène et d'une modération n'est pas connu. C'est un plafond
 * qu'on se donne, et que la page « Marge par abonné » confrontera au coût
 * réellement enregistré dans `api_usage`.
 *
 * L'enjeu est faible : au prix de l'offre Pro, la marge brute reste au-dessus
 * de 60 % tant que l'IA coûte moins de 0,33 € par vidéo (voir
 * docs/economie-credits.md). Le budget est donc pris avec trois fois de marge.
 */
export const BUDGET_IA_EUR_PAR_VIDEO_60 = 0.1;

export interface CoutVideo {
  /** Rendu Remotion, d'après les CPU-s mesurées. */
  rendu: number;
  /** Synthèse vocale ElevenLabs. */
  voix: number;
  /** Budget IA (voir {@link BUDGET_IA_EUR_PAR_VIDEO_60}) — pas une mesure. */
  ia: number;
  total: number;
}

/**
 * Ce qu'une vidéo coûte en euros, hors frais Stripe et coûts fixes.
 *
 * `qualite` double le budget IA : le mode qualité max remplace Sonnet par
 * Opus pour la mise en scène, soit exactement deux fois le prix du jeton au
 * relevé du {@link RELEVE_LE}. Le rendu et la voix, eux, ne changent pas.
 */
export function coutVideoEur(secondes: number, qualite = false): CoutVideo {
  const rendu = coutRenduUsdParSeconde() * secondes * EUR_PAR_USD;
  const caracteres = secondes * VOIX_CARACTERES_PAR_SECONDE;
  const voix = (coutVoixUsd(VOIX_MODELE_DEFAUT, caracteres) ?? 0) * EUR_PAR_USD;
  const ia = (BUDGET_IA_EUR_PAR_VIDEO_60 * secondes) / 60 * (qualite ? 2 : 1);
  return { rendu, voix, ia, total: rendu + voix + ia };
}

// --------------------------------------------------------------------- TVA

/**
 * Taux de TVA appliqué aux abonnements, en pourcentage.
 *
 * À COMPLÉTER : tant que l'entreprise est en franchise en base, elle ne
 * facture pas de TVA et le taux est 0 ; au-delà du seuil, les prix affichés
 * (17,99 € / 34,99 € / 54,99 €) deviennent des prix TTC et le chiffre
 * d'affaires réel est divisé par 1,20. La marge est calculée sur le CA HT
 * dans les deux cas — c'est le seul calcul qui reste juste après le passage.
 *
 * Aucune valeur n'est devinée ici : 0 est l'état de départ d'une entreprise
 * nouvellement immatriculée, à confirmer par le propriétaire.
 */
export const TVA_POURCENT = 0;

/** Chiffre d'affaires hors taxes correspondant à un prix affiché. */
export const htDepuisAffiche = (affiche: number) => affiche / (1 + TVA_POURCENT / 100);

/**
 * Seuil d'alerte de la page « Marge par abonné » : en dessous, un abonné
 * coûte trop cher par rapport à ce qu'il paie, et l'écran le signale.
 */
export const MARGE_ALERTE_POURCENT = 40;

/** Objectif de marge brute de la grille de crédits (docs/economie-credits.md). */
export const MARGE_CIBLE_POURCENT = 60;
