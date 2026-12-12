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
  /**
   * Côté du cube de la tête.
   *
   * 0,46 pour une taille totale de 1,48 : la tête fait 31 % du personnage.
   * Elle en faisait 38 %, ce qui donnait une silhouette de poupon là où les
   * vidéos de référence tiennent autour de 30 %. C'est le réglage qui change
   * le plus la lecture d'un plan large.
   */
  headSize: 0.46,
  /** Torse large et carré : c'est lui qui porte la tenue et la carrure. */
  torsoW: 0.60, torsoH: 0.50, torsoD: 0.33,
  armW: 0.165, armH: 0.225, armD: 0.175,
  legW: 0.225, legH: 0.255, legD: 0.225,
  /** Chaussure : un bloc posé au sol, sans quoi la jambe s'arrête en l'air. */
  footH: 0.075, footL: 0.30, footW: 0.235,
  shoulderY: 0.96,
  hipY: 0.52,
  /**
   * Hauteur de la base de la tête.
   *
   * Quatre centimètres au-dessus du haut du torse, et non posée dessus : sans
   * ce jeu, la tête glisse au lieu de pivoter dès qu'une pose la fait tourner,
   * et le cou n'existe pas.
   */
  neckY: 1.06,
  totalH: 1.52,
  /** Débord des cheveux au-dessus du cube de la tête. */
  cheveux: 0.05,
  /**
   * Hauteur des yeux au-dessus du CENTRE de la tête.
   *
   * Les yeux sont dessinés à 52 sur les 128 unités de `face.ts`, et le plan du
   * visage couvre 94 % du côté de la tête : (64 − 52) / 128 × 0,94 × headSize.
   */
  yeuxDepuisCentre: 0.0405,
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
  seated: -0.47,
  seated_slumped: -0.51,
  seated_hand_up: -0.47,
  walking: 0,
  running: 0.04,
  pointing: 0,
  hands_on_head: 0,
  arms_crossed: 0,
  waving: 0,
  shrug: 0,
  sitting_floor: -0.73,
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
