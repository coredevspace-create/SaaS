import { DEFAULT_RENDER_CONFIG, type RenderConfig } from '@storybloc/shared';

/**
 * Estimation de la durée d'un rendu.
 *
 * RÈGLE : aucune durée de rendu n'est écrite en dur dans un écran, et le
 * modèle décrit l'architecture RÉELLE, pas celle qu'on vise.
 *
 * Ce chiffre a menti deux fois :
 *  — « environ une minute », hérité d'un prototype à 0,48 CPU-s par image,
 *    alors que la scène complète est à 1,18 ;
 *  — puis « 2 min à 5 min », calculé sur 20 Lambdas alors que
 *    `apps/worker/src/render.ts` appelle `renderMedia` en LOCAL et que
 *    Remotion Lambda n'est branché nulle part.
 *
 * Le mode vient donc de la même configuration que celle du worker
 * (RENDER_MODE, RENDER_CONCURRENCY), et il passera tout seul à la bonne
 * valeur le jour où la porte 1 bascule le rendu sur Lambda.
 */

const FPS = 30;

/** Mesuré au banc sur la scène complète, sans GPU, en gl:'swangle'. */
const CPU_S_PER_FRAME = 1.18;

/**
 * Temps MUR par image en local, mesuré : 235 images en ~100 s sur 4 vCPU.
 *
 * On ne modélise aucun gain par `RENDER_CONCURRENCY` : au banc, la concurrence 4
 * s'est révélée PLUS LENTE que la concurrence 1 (0,512 contre 0,407 CPU-s par
 * image). SwiftShader répartit déjà la rastérisation sur tous les cœurs, et
 * ouvrir plusieurs onglets ne fait qu'ajouter de la contention. Inventer une
 * division par la concurrence rendrait l'estimation optimiste pour de mauvaises
 * raisons.
 */
const LOCAL_WALL_S_PER_FRAME = 0.43;
/** Une seule machine très peu concurrente perd quand même un peu. */
const LOCAL_LOW_CONCURRENCY_PENALTY = 1.25;

/** Démarrage de Chrome et chargement du bundle, par Lambda. */
const LAMBDA_BOOT_S = 5;

/** Mesure directe du temps mur : moins d'incertitude qu'un modèle Lambda. */
const PESSIMISM_LOCAL = 1.6;
/** File d'attente, démarrages à froid, scènes lourdes. */
const PESSIMISM_LAMBDA = 2.5;

/** En dessous, la médiane n'est pas représentative : on garde le modèle. */
export const MIN_SAMPLES = 5;

/** Agrégat renvoyé par la fonction SQL `render_time_ratios()`. */
export type RatioStats = {
  /** Secondes de rendu par seconde de vidéo. */
  p50: number;
  p90: number;
  /** Nombre de rendus réussis agrégés. */
  n: number;
};

export type Estimate = {
  lowS: number;
  highS: number;
  /** `measured` : calculé depuis les rendus réels. `modelled` : depuis le banc. */
  source: 'measured' | 'modelled';
  /** Mode sur lequel le modèle s'appuie (toujours renseigné, même en `measured`). */
  mode: RenderConfig['mode'];
  /** Prêt à afficher, déjà arrondi. */
  label: string;
};

function fmt(seconds: number): string {
  if (seconds < 90) return `${Math.max(5, Math.round(seconds / 5) * 5)} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return m ? `${h} h ${m}` : `${h} h`;
}

/** Modèle issu du banc, utilisé tant que l'historique est trop court. */
function modelled(durationS: number, cfg: RenderConfig): { lowS: number; highS: number } {
  const frames = durationS * FPS;
  if (cfg.mode === 'lambda') {
    const low = (frames * CPU_S_PER_FRAME) / Math.max(1, cfg.concurrency) + LAMBDA_BOOT_S;
    return { lowS: low, highS: low * PESSIMISM_LAMBDA };
  }
  // Local : une seule machine, throughput mesuré, aucun gain de concurrence.
  const penalty = cfg.concurrency < 2 ? LOCAL_LOW_CONCURRENCY_PENALTY : 1;
  const low = frames * LOCAL_WALL_S_PER_FRAME * penalty;
  return { lowS: low, highS: low * PESSIMISM_LOCAL };
}

export function estimateRender(
  durationS: number,
  stats: RatioStats | null = null,
  cfg: RenderConfig = DEFAULT_RENDER_CONFIG,
): Estimate {
  let lowS: number;
  let highS: number;
  let source: Estimate['source'];

  if (stats && stats.n >= MIN_SAMPLES && stats.p50 > 0 && stats.p90 > 0) {
    lowS = stats.p50 * durationS;
    highS = Math.max(stats.p90 * durationS, lowS);
    source = 'measured';
  } else {
    ({ lowS, highS } = modelled(durationS, cfg));
    source = 'modelled';
  }

  // Deux bornes qui s'arrondissent pareil ne s'affichent qu'une fois :
  // « 13 min à 13 min » ne veut rien dire.
  const a = fmt(lowS);
  const b = fmt(highS);
  return { lowS, highS, source, mode: cfg.mode, label: a === b ? a : `${a} à ${b}` };
}
