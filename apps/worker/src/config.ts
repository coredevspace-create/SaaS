/**
 * Modèles et réglages, tous surchargeables par variable d'environnement (§6) :
 * changer de modèle ne doit jamais demander un redéploiement.
 *
 * QUI FAIT QUOI. OpenAI écrit — l'intrigue, le script, leurs régénérations.
 * Claude fait la vidéo — la mise en scène (plan de tournage) — et la
 * modération, en entrée comme en sortie. ElevenLabs fait la voix. Un seul
 * fournisseur par métier : quand une sortie est mauvaise, on sait qui
 * interroger.
 */

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

const env = (k: string, d: string) => process.env[k]?.trim() || d;

export const config = {
  // ---- OpenAI : l'écriture ----
  /**
   * Modèle d'écriture. Défaut `gpt-6.2-sol`, « our go-to model for everyday
   * work », 2 $ / 10 $ par million de jetons (page Models et page Pricing,
   * relevées le 10 décembre 2026). C'est un DÉFAUT, pas un choix gravé :
   * `OPENAI_SCRIPT_MODEL` le remplace sans redéploiement.
   *
   * Pourquoi pas `gpt-6.1-terra`, le seul que la doc décrive avec « clear,
   * natural writing » ? Parce que la phrase vend d'abord l'efficacité, et
   * qu'ici le texte est minuscule — un script de 60 s fait 150 mots, soit
   * quelques centaines de jetons en sortie. L'écart de prix entre les deux
   * se compte en millièmes d'euro par vidéo, l'écart d'écriture se voit. À
   * mesurer sur de vraies sorties avant de trancher pour de bon.
   *
   * Les modèles `gpt-5*` ne sont pas retenus : la page des dépréciations les
   * arrête le 11 décembre 2026, c'est-à-dire demain.
   */
  openaiScriptModel: env('OPENAI_SCRIPT_MODEL', 'gpt-6.2-sol'),
  /** Option « qualité max » de l'offre Pro : le modèle phare. */
  openaiQualityModel: env('OPENAI_SCRIPT_QUALITY_MODEL', 'gpt-6.2-astra'),

  // ---- Claude : la vidéo et la modération ----
  /** Mise en scène : le plan de tournage, validé contre le catalogue. */
  stagingModel: env('STORYBLOC_STAGING_MODEL', 'claude-sonnet-5-5'),
  qualityModel: env('STORYBLOC_QUALITY_MODEL', 'claude-opus-5-5'),
  /** Filtre d'entrée ET relecture du script écrit par OpenAI (§10). */
  moderationModel: env('STORYBLOC_MODERATION_MODEL', 'claude-haiku-5-5'),
  moderationEffort: env('STORYBLOC_MODERATION_EFFORT', 'low') as Effort,
  stagingEffort: env('STORYBLOC_STAGING_EFFORT', 'medium') as Effort,
  /** Relances après une sortie invalide : « 2 essais max » (§6, étape 2). */
  maxRetries: Number(env('STORYBLOC_MAX_RETRIES', '2')),
};

/**
 * Prix en dollars par million de jetons, pour la table `api_usage` (§8).
 *
 * Anthropic : page de prix d'Anthropic. OpenAI : page Pricing, tableau
 * « Standard », contexte court, relevée le 10 décembre 2026. Ce n'est qu'une
 * ESTIMATION destinée à suivre la marge — la facture fait foi, et un modèle
 * absent de cette table donne simplement `cost_eur = 0` plutôt qu'un chiffre
 * inventé.
 */
const PRICES: Record<string, { in: number; out: number; cacheRead: number }> = {
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
  'gpt-6.2-astra': { in: 8, out: 40, cacheRead: 0.4 },
  'gpt-6.2-sol': { in: 2, out: 10, cacheRead: 0.1 },
  'gpt-6.1-terra': { in: 1, out: 5, cacheRead: 0.05 },
  'gpt-6-luna': { in: 0.1, out: 0.5, cacheRead: 0.01 },
};

export function estimateCostUsd(
  model: string,
  u: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null },
): number | null {
  // Les identifiants OpenAI datés (« gpt-6.2-sol-2026-11-04 ») portent le
  // même prix que leur alias : on retombe sur le préfixe le plus long connu.
  const p = PRICES[model] ?? PRICES[Object.keys(PRICES).filter((k) => model.startsWith(k)).sort((a, b) => b.length - a.length)[0] ?? ''];
  if (!p) return null;
  const read = u.cache_read_input_tokens ?? 0;
  const write = u.cache_creation_input_tokens ?? 0;
  return (u.input_tokens * p.in + write * p.in * 1.25 + read * p.cacheRead + u.output_tokens * p.out) / 1e6;
}

/** Conversion pour `api_usage.cost_eur`. Estimation : la facture fait foi. */
export const EUR_PER_USD = Number(env('STORYBLOC_EUR_PER_USD', '0.92'));
/** ElevenLabs, palier Scale : 0,000165 $ par caractère (docs/spike-voix.md). */
export const VOICE_USD_PER_CHAR = Number(env('STORYBLOC_VOICE_USD_PER_CHAR', '0.000165'));
