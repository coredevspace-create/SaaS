import { dimensions } from '../images/dimensions.ts';

/**
 * Ce qu'une illustration de catalogue doit respecter, et la vérification
 * elle-même.
 *
 * À part des actions serveur pour deux raisons : un fichier « use server »
 * ne peut rien exporter d'autre que des fonctions asynchrones, et ces règles
 * doivent être lisibles par un test sans démarrer Next.
 */

/** 2 Mo : un WebP de 900×1200 bien exporté pèse autour de 100 Ko. Au-delà,
 *  l'image n'est pas optimisée, et douze d'entre elles sur un téléphone en
 *  4G rendent la grille inutilisable. */
export const POIDS_MAX = 2 * 1024 * 1024;

/** La vignette monte à 280 px sur grand écran, soit 560 px en densité 2. */
export const LARGEUR_MIN = 600;

/** Portrait 3:4, avec la tolérance d'un recadrage fait à la main. */
export const RATIO = 3 / 4;
export const RATIO_TOLERANCE = 0.04;

export const TYPE_MIME: Record<string, string> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

export type Controle =
  | { ok: true; format: 'png' | 'jpeg' | 'webp'; largeur: number; hauteur: number }
  | { ok: false; message: string };

/**
 * Vérifie une illustration à partir de ses OCTETS.
 *
 * Pas à partir de `file.type` : c'est une chaîne envoyée par le navigateur,
 * et un fichier nommé `.webp` n'est pas un WebP. On lit l'en-tête, on en
 * tire le format réel et les dimensions, et on refuse ce qu'on ne sait pas
 * lire — qui serait de toute façon illisible pour le navigateur d'en face.
 */
export function controler(octets: Uint8Array, poids: number): Controle {
  if (poids > POIDS_MAX) {
    return { ok: false, message: `Image trop lourde (${Math.round(poids / 1024)} Ko). Maximum ${POIDS_MAX / 1024 / 1024} Mo.` };
  }
  const d = dimensions(octets);
  if (!d) return { ok: false, message: 'Format non reconnu. Attendu : WebP, PNG ou JPEG.' };
  if (d.largeur < LARGEUR_MIN) {
    return { ok: false, message: `Image trop petite (${d.largeur}×${d.hauteur}). Minimum ${LARGEUR_MIN} px de large.` };
  }
  const ratio = d.largeur / d.hauteur;
  if (Math.abs(ratio - RATIO) > RATIO_TOLERANCE) {
    return { ok: false, message: `Format attendu : portrait 3:4 (par exemple 900×1200). Celle-ci fait ${d.largeur}×${d.hauteur}.` };
  }
  return { ok: true, format: d.format, largeur: d.largeur, hauteur: d.hauteur };
}
