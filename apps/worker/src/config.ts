/**
 * Modèles et réglages, tous surchargeables par variable d'environnement (§6) :
 * changer de modèle ne doit jamais demander un redéploiement.
 */

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

const env = (k: string, d: string) => process.env[k]?.trim() || d;

export const config = {
  /** Script et mise en scène. `claude-opus-5-5` pour l'option « qualité max » (§6). */
  scriptModel: env('STORYBLOC_SCRIPT_MODEL', 'claude-sonnet-5-5'),
  stagingModel: env('STORYBLOC_STAGING_MODEL', 'claude-sonnet-5-5'),
  qualityModel: env('STORYBLOC_QUALITY_MODEL', 'claude-opus-5-5'),
  /** Filtre d'entrée (§10) : rapide et peu cher. */
  moderationModel: env('STORYBLOC_MODERATION_MODEL', 'claude-haiku-5-5'),
  moderationEffort: env('STORYBLOC_MODERATION_EFFORT', 'low') as Effort,
  scriptEffort: env('STORYBLOC_SCRIPT_EFFORT', 'high') as Effort,
  stagingEffort: env('STORYBLOC_STAGING_EFFORT', 'medium') as Effort,
  /** Relances après une sortie invalide : « 2 essais max » (§6, étape 2). */
  maxRetries: Number(env('STORYBLOC_MAX_RETRIES', '2')),
};

/**
 * Prix en dollars par million de jetons, pour la table `api_usage` (§8).
 * À tenir à jour depuis la page de prix d'Anthropic : ce n'est qu'une
 * estimation, la facture fait foi.
 */
const PRICES: Record<string, { in: number; out: number; cacheRead: number }> = {
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
};

export function estimateCostUsd(
  model: string,
  u: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null },
): number | null {
  const p = PRICES[model];
  if (!p) return null;
  const read = u.cache_read_input_tokens ?? 0;
  const write = u.cache_creation_input_tokens ?? 0;
  return (u.input_tokens * p.in + write * p.in * 1.25 + read * p.cacheRead + u.output_tokens * p.out) / 1e6;
}

/** Conversion pour `api_usage.cost_eur`. Estimation : la facture fait foi. */
export const EUR_PER_USD = Number(env('STORYBLOC_EUR_PER_USD', '0.92'));
/** ElevenLabs, palier Scale : 0,000165 $ par caractère (docs/spike-voix.md). */
export const VOICE_USD_PER_CHAR = Number(env('STORYBLOC_VOICE_USD_PER_CHAR', '0.000165'));
