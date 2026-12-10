import { EUR_PAR_USD, PRIX_VOIX_USD_PAR_CARACTERE, VOIX_MODELE_DEFAUT, coutJetonsUsd, coutRenduUsdParSeconde } from '@storybloc/shared';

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
 * Les prix ne sont PLUS ici : ils sont dans `@storybloc/shared/couts.ts`,
 * avec leur source et la date de relevé, parce que le web en a besoin aussi
 * (page « Marge par abonné », docs/economie-credits.md). Un prix ne doit
 * exister qu'à un seul endroit.
 *
 * Ce qui reste ici : les surcharges par variable d'environnement, pour
 * pouvoir corriger un taux de change ou un prix en production sans attendre
 * un déploiement.
 */
export const estimateCostUsd = coutJetonsUsd;

/** Conversion pour `api_usage.cost_eur`. Estimation : la facture fait foi. */
export const EUR_PER_USD = Number(env('STORYBLOC_EUR_PER_USD', String(EUR_PAR_USD)));

/**
 * Prix du caractère de synthèse. Défaut : le prix publié du modèle utilisé en
 * production, relevé le 10/12/2026 (voir `couts.ts`). Était 0,000165 $, soit
 * le double du prix publié — un relevé ancien jamais revérifié.
 */
export const VOICE_USD_PER_CHAR = Number(
  env('STORYBLOC_VOICE_USD_PER_CHAR', String(PRIX_VOIX_USD_PAR_CARACTERE[env('STORYBLOC_VOICE_MODEL', VOIX_MODELE_DEFAUT)] ?? PRIX_VOIX_USD_PAR_CARACTERE[VOIX_MODELE_DEFAUT])),
);

/**
 * Prix de la seconde de vidéo rendue, en euros. Défaut : le coût calculé
 * depuis les CPU-secondes mesurées au banc et le tarif Fargate publié (voir
 * `couts.ts`). Il valait 0, ce qui faisait entrer chaque rendu dans
 * `api_usage` à coût nul et rendait la marge fausse par construction.
 */
export const RENDER_EUR_PER_SECOND = Number(
  env('STORYBLOC_RENDER_EUR_PER_SECOND', String(coutRenduUsdParSeconde() * EUR_PAR_USD)),
);
