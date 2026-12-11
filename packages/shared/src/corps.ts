import type { Pose } from './catalog.ts';
import type { Sujet } from './framing.ts';

/**
 * Les mesures du personnage, et les emplacements où le poser dans un décor.
 *
 * Elles vivent ici, et pas dans le moteur de rendu, parce que trois choses
 * différentes en ont besoin : le moteur pour construire le maillage, le
 * cadrage pour savoir où est la tête, et les tests pour vérifier le cadrage
 * sans lancer de rendu. Deux copies auraient divergé au premier ajustement.
 */
export const CORPS = {
  /** Côté du cube de la tête. */
  headSize: 0.56,
  torsoW: 0.50, torsoH: 0.44, torsoD: 0.29,
  armW: 0.150, armH: 0.205, armD: 0.165,
  legW: 0.180, legH: 0.235, legD: 0.195,
  shoulderY: 0.86,
  hipY: 0.47,
  /** Hauteur de la base de la tête. */
  neckY: 0.91,
  totalH: 1.47,
  /** Débord des cheveux au-dessus du cube de la tête. */
  cheveux: 0.05,
  /** Hauteur des yeux au-dessus du CENTRE de la tête (cf. face.ts). */
  yeuxDepuisCentre: 0.049,
} as const;

/**
 * Décalage vertical de la racine selon la pose : un personnage assis a la
 * tête quarante-deux centimètres plus bas qu'un personnage debout, et viser
 * une hauteur fixe décadre tous ses gros plans.
 *
 * C'est la SOURCE de `POSE_RIG[…].rootY` dans le moteur, pas une copie.
 */
export const POSE_ROOT_Y: Record<Pose, number> = {
  standing: 0,
  seated: -0.42,
  seated_slumped: -0.46,
  seated_hand_up: -0.42,
  walking: 0,
  running: 0.04,
  pointing: 0,
  hands_on_head: 0,
  arms_crossed: 0,
  waving: 0,
  shrug: 0,
  sitting_floor: -0.68,
};
/**
 * Emplacements nommés d'un décor.
 *
 * La mise en scène choisit un `anchor` (0-5), jamais des coordonnées : elle ne
 * peut donc pas placer un personnage dans un mur, et on peut déplacer un
 * pupitre sans invalider les projets déjà rendus.
 */
export interface Emplacement {
  pos: [number, number, number];
  facing: number;
}

export const ANCRAGES: Record<string, Emplacement[]> = {
  classroom_day: [
    { pos: [0, 0, 0], facing: 0 },            // 0 — héros, 1er rang centre
    { pos: [-1.05, 0, -0.1], facing: 0 },     // 1 — voisin gauche
    { pos: [1.05, 0, -0.1], facing: 0 },      // 2 — voisin droite
    { pos: [0.9, 0, 1.75], facing: Math.PI }, // 3 — devant le tableau
    { pos: [-2.1, 0, 0.5], facing: 0.2 },     // 4
    { pos: [2.1, 0, 0.5], facing: -0.2 },     // 5
  ],
};

/** Les emplacements d'un décor, avec repli sur la salle de classe. */
export const ancrages = (set: string): Emplacement[] =>
  ANCRAGES[set] ?? ANCRAGES.classroom_day!;

/**
 * Ce qu'il faut savoir d'un personnage pour le cadrer : où est sa tête, et
 * quelle place il prend. Tout en découle de sa position et de sa pose.
 */
export function sujetDepuis(
  pos: [number, number, number],
  pose: Pose,
  facing = 0,
): Sujet {
  const racine = POSE_ROOT_Y[pose] ?? 0;
  const centreTete = pos[1] + racine + CORPS.neckY + CORPS.headSize / 2;
  return {
    x: pos[0],
    z: pos[2],
    yeux: centreTete + CORPS.yeuxDepuisCentre,
    sommet: centreTete + CORPS.headSize / 2 + CORPS.cheveux,
    menton: centreTete - CORPS.headSize / 2,
    hauteur: pos[1] + racine + CORPS.totalH + CORPS.cheveux,
    // Rayon d'encombrement : la demi-diagonale de la tête, qui est un cube —
    // prendre la demi-largeur laisserait la caméra entrer par un coin.
    rayon: (CORPS.headSize * Math.SQRT2) / 2,
    facing,
  };
}
