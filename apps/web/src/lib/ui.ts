import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...i: ClassValue[]) => twMerge(clsx(i));

/** Les six pastels, dans l'ordre. Servent aux vignettes et aux pastilles —
 *  jamais de fond de carte. */
export const PASTELS = ['rose', 'magenta', 'peach', 'mint', 'cyan', 'sand'] as const;
export type Pastel = (typeof PASTELS)[number];

export const pastelBg: Record<Pastel, string> = {
  rose: 'bg-[#ffe4ea]', magenta: 'bg-[#fbe7f1]', peach: 'bg-[#ffede4]',
  mint: 'bg-[#e7f3ee]', cyan: 'bg-[#e3fbfa]', sand: 'bg-[#f2efe6]',
};
export const pastelStrong: Record<Pastel, string> = {
  rose: 'bg-[#ffc9d5]', magenta: 'bg-[#f6cce0]', peach: 'bg-[#ffd5c2]',
  mint: 'bg-[#cbe6da]', cyan: 'bg-[#bff3f1]', sand: 'bg-[#e3dcc8]',
};

/** Pastel stable pour une chaîne donnée : la même vidéo garde sa couleur
 *  d'un chargement à l'autre. */
export const pastelFor = (seed: string): Pastel => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PASTELS[h % PASTELS.length]!;
};

/** 1 crédit = 30 s (§9). Le mode qualité maximale consomme 1,5 fois plus. */
export const creditsFor = (durationS: number, qualityMax = false) =>
  Math.ceil((durationS / 30) * (qualityMax ? 1.5 : 1));
