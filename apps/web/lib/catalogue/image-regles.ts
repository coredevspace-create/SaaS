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

/**
 * Les deux catalogues n'attendent pas la même image.
 *
 * Un personnage est une fiche portrait 3:4. Un décor est un rendu du lieu
 * VIDE, au format de la vidéo — 9:16 —, parce que c'est exactement ce que
 * l'utilisateur verra derrière ses personnages : lui montrer un décor
 * recadré en portrait reviendrait à lui mentir sur le cadrage.
 */
export interface Regles {
  /** Largeur sur hauteur. */
  ratio: number;
  tolerance: number;
  largeurMin: number;
  /** Exemple de dimensions, cité dans le message d'erreur. */
  exemple: string;
  /** Nom du format, cité lui aussi (« portrait 3:4 »). */
  nom: string;
}

export const REGLES_PERSONNAGE: Regles = {
  ratio: RATIO,
  tolerance: RATIO_TOLERANCE,
  largeurMin: LARGEUR_MIN,
  exemple: '900×1200',
  nom: 'portrait 3:4',
};

/** 9:16, le format de la vidéo. 608 px de large suffisent : la vignette d'un
 *  décor ne dépasse pas 304 px, soit 608 en densité 2. */
export const REGLES_DECOR: Regles = {
  ratio: 9 / 16,
  tolerance: 0.02,
  largeurMin: 608,
  exemple: '1080×1920',
  nom: 'vertical 9:16',
};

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
export function controler(octets: Uint8Array, poids: number, regles: Regles = REGLES_PERSONNAGE): Controle {
  if (poids > POIDS_MAX) {
    return { ok: false, message: `Image trop lourde (${Math.round(poids / 1024)} Ko). Maximum ${POIDS_MAX / 1024 / 1024} Mo.` };
  }
  const d = dimensions(octets);
  if (!d) return { ok: false, message: 'Format non reconnu. Attendu : WebP, PNG ou JPEG.' };
  if (d.largeur < regles.largeurMin) {
    return { ok: false, message: `Image trop petite (${d.largeur}×${d.hauteur}). Minimum ${regles.largeurMin} px de large.` };
  }
  const ratio = d.largeur / d.hauteur;
  if (Math.abs(ratio - regles.ratio) > regles.tolerance) {
    return { ok: false, message: `Format attendu : ${regles.nom} (par exemple ${regles.exemple}). Celle-ci fait ${d.largeur}×${d.hauteur}.` };
  }
  return { ok: true, format: d.format, largeur: d.largeur, hauteur: d.hauteur };
}
