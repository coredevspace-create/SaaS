/**
 * Estimation de la durée d'un rendu.
 *
 * RÈGLE : aucune durée de rendu ne doit être écrite en dur dans un écran.
 * Le chiffre a déjà menti une fois — « environ une minute », hérité d'un
 * prototype à 0,48 CPU-s par image, alors que la scène complète (ombres,
 * biseaux, décor meublé, props glTF) est à 1,18. Pour 60 s de vidéo cela fait
 * 2 124 CPU-s : environ 2 min à 20 Lambdas, et près de 13 min sans découpage.
 * Promettre une minute et en livrer douze est pire que d'annoncer huit minutes
 * et d'en livrer cinq.
 *
 * La vérité vit dans `render_jobs` : `started_at` et `finished_at` des rendus
 * réussis. Tant que l'historique est trop court, on affiche une FOURCHETTE
 * issue du banc de mesure, volontairement pessimiste — jamais un point.
 *
 * Pendant le rendu, c'est l'avancement réel qui commande (voir
 * render-progress.tsx) : cette estimation ne sert qu'AVANT le lancement et
 * pendant les premiers pourcents, quand l'extrapolation ne veut encore rien
 * dire.
 */

/** Mesuré au banc sur la scène complète, sans GPU, en gl:'swangle'. */
const CPU_S_PER_FRAME = 1.18;
const FPS = 30;
/** Découpage retenu : 20 à 25 Lambdas est l'optimum coût/latence mesuré. */
const LAMBDAS = 20;
const LAMBDA_BOOT_S = 5;
/** Marge pour la file d'attente, les démarrages à froid et les scènes lourdes. */
const PESSIMISM = 2.5;
/** En dessous, la médiane n'est pas représentative : on garde le modèle. */
const MIN_SAMPLES = 5;

export type RenderSample = {
  /** Durée de la vidéo produite, en secondes. */
  durationS: number;
  /** Temps mur du rendu, en millisecondes. */
  elapsedMs: number;
};

export type Estimate = {
  lowS: number;
  highS: number;
  /** `measured` : calculé depuis render_jobs. `modelled` : depuis le banc. */
  source: 'measured' | 'modelled';
  /** Prêt à afficher, déjà arrondi. */
  label: string;
};

function fmt(seconds: number): string {
  if (seconds < 90) return `${Math.max(5, Math.round(seconds / 5) * 5)} s`;
  return `${Math.round(seconds / 60)} min`;
}

/** Quantile linéaire sur une liste déjà triée. */
function quantile(sorted: number[], q: number): number {
  if (sorted.length === 1) return sorted[0]!;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

export function estimateRender(durationS: number, samples: RenderSample[] = []): Estimate {
  const ratios = samples
    .filter((s) => s.durationS > 0 && s.elapsedMs > 0 && Number.isFinite(s.elapsedMs))
    .map((s) => s.elapsedMs / 1000 / s.durationS)
    .sort((a, b) => a - b);

  let lowS: number;
  let highS: number;
  let source: Estimate['source'];

  if (ratios.length >= MIN_SAMPLES) {
    lowS = quantile(ratios, 0.5) * durationS;
    highS = quantile(ratios, 0.9) * durationS;
    source = 'measured';
  } else {
    const cpuS = durationS * FPS * CPU_S_PER_FRAME;
    lowS = cpuS / LAMBDAS + LAMBDA_BOOT_S;
    highS = lowS * PESSIMISM;
    source = 'modelled';
  }

  // Deux bornes qui s'arrondissent pareil ne s'affichent qu'une fois :
  // « 2 min à 2 min » ne veut rien dire.
  const a = fmt(lowS);
  const b = fmt(highS);
  return { lowS, highS, source, label: a === b ? a : `${a} à ${b}` };
}
