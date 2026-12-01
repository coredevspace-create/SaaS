/**
 * Estimation du temps de rendu.
 *
 * RÈGLE : ce chiffre ne doit JAMAIS être écrit en dur dans un écran. Il a déjà
 * menti une fois — l'interface annonçait « environ une minute », valeur héritée
 * du prototype (0,48 CPU-s par image) alors que la passe qualité est à 1,18.
 * Promettre une minute et en livrer douze est pire qu'annoncer huit minutes et
 * en livrer cinq.
 *
 * La vérité vit dans `render_jobs` : `started_at` et `finished_at` de chaque
 * rendu réussi. Tant qu'il n'y a pas assez d'historique, on affiche une
 * FOURCHETTE prudente calculée depuis la mesure du spike, jamais un point.
 */

/** Mesuré au banc, scène complète : ombres, biseaux, décor meublé, props glTF. */
const CPU_S_PER_FRAME = 1.18;
const FPS = 30;
/** Découpage retenu : 20 à 25 Lambdas est l'optimum coût/latence mesuré. */
const LAMBDAS = 20;
const LAMBDA_BOOT_S = 5;
/** En dessous, la moyenne n'est pas représentative : on reste sur la fourchette. */
const MIN_SAMPLES = 5;

export type RenderSample = { durationS: number; elapsedMs: number };

export type Estimate = {
  /** Secondes. Égales si l'estimation vient de mesures réelles. */
  lowS: number;
  highS: number;
  /** `measured` = calculé depuis render_jobs ; `modelled` = depuis le banc. */
  source: 'measured' | 'modelled';
  label: string;
};

const fmt = (s: number) =>
  s < 90 ? `${Math.round(s / 5) * 5} s` : `${Math.round(s / 60)} min`;

export function estimateRender(durationS: number, samples: RenderSample[] = []): Estimate {
  const usable = samples.filter((s) => s.durationS > 0 && s.elapsedMs > 0);

  if (usable.length >= MIN_SAMPLES) {
    // Secondes de rendu par seconde de vidéo, observées.
    const ratios = usable.map((s) => s.elapsedMs / 1000 / s.durationS).sort((a, b) => a - b);
    const p50 = ratios[Math.floor(ratios.length * 0.5)]!;
    const p90 = ratios[Math.floor(ratios.length * 0.9)]!;
    const low = p50 * durationS;
    const high = p90 * durationS;
    // Deux bornes qui s'arrondissent pareil doivent s'afficher une seule fois :
    // « 2 min à 2 min » ne veut rien dire.
    const a = fmt(low), b = fmt(high);
    return { lowS: low, highS: high, source: 'measured', label: a === b ? a : `${a} à ${b}` };
  }

  // Pas d'historique : modèle issu du banc, volontairement pessimiste.
  const cpuS = durationS * FPS * CPU_S_PER_FRAME;
  const best = cpuS / LAMBDAS + LAMBDA_BOOT_S;
  const worst = best * 2.5;   // files d'attente, démarrages à froid, scènes lourdes
  const a = fmt(best), b = fmt(worst);
  return { lowS: best, highS: worst, source: 'modelled', label: a === b ? a : `${a} à ${b}` };
}

/** Temps restant pour un rendu en cours, depuis son avancement réel. */
export function remaining(progressPct: number, startedAt: string): string | null {
  if (progressPct <= 2) return null;        // trop tôt pour extrapoler
  const elapsed = (Date.now() - new Date(startedAt).getTime()) / 1000;
  if (!Number.isFinite(elapsed) || elapsed <= 0) return null;
  const total = elapsed / (progressPct / 100);
  const left = Math.max(0, total - elapsed);
  return fmt(left);
}
