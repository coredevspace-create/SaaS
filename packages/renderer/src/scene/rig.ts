import type { Pose } from '@storybloc/shared';

/**
 * Le personnage est du CODE, pas un GLB.
 *
 * Conséquences directes sur le cahier des charges :
 *  - "1 personnage de base personnalisable" devient gratuit et infini
 *    (peau/cheveux/haut/lunettes sont des props, pas des variantes exportées) ;
 *  - "12 poses" devient ce tableau, pas 12 exports Blender ;
 *  - la table `characters` de Supabase stocke 6 champs scalaires, rien de lourd ;
 *  - aucun GLB à charger côté rendu => pas de delayRender sur le personnage,
 *    donc une classe entière de bugs d'images noires disparaît.
 *
 * Angles en radians. Convention : x = flexion avant/arrière, z = écartement.
 */

export type Joint = { x?: number; y?: number; z?: number };

export type PoseRig = {
  /** Décalage vertical de la racine (un personnage assis descend). */
  rootY: number;
  torso: Joint;
  head: Joint;
  armL: Joint;
  armR: Joint;
  forearmL?: Joint;
  forearmR?: Joint;
  legL: Joint;
  legR: Joint;
  shinL?: Joint;
  shinR?: Joint;
};

const D = Math.PI / 180;

export const POSE_RIG: Record<Pose, PoseRig> = {
  standing: {
    rootY: 0,
    torso: {}, head: {},
    armL: { z: 4 * D }, armR: { z: -4 * D },
    legL: {}, legR: {},
  },
  seated: {
    rootY: -0.42,
    torso: {}, head: {},
    armL: { x: -15 * D, z: 6 * D }, armR: { x: -15 * D, z: -6 * D },
    legL: { x: -85 * D }, legR: { x: -85 * D },
    shinL: { x: 85 * D }, shinR: { x: 85 * D },
  },
  seated_slumped: {
    rootY: -0.46,
    torso: { x: 16 * D }, head: { x: 14 * D },
    armL: { x: -28 * D, z: 10 * D }, armR: { x: -28 * D, z: -10 * D },
    legL: { x: -80 * D }, legR: { x: -78 * D },
    shinL: { x: 72 * D }, shinR: { x: 70 * D },
  },
  seated_hand_up: {
    rootY: -0.42,
    torso: { x: -4 * D }, head: { x: -6 * D },
    armL: { x: -15 * D, z: 6 * D }, armR: { x: -165 * D, z: -12 * D },
    legL: { x: -85 * D }, legR: { x: -85 * D },
    shinL: { x: 85 * D }, shinR: { x: 85 * D },
  },
  walking: {
    rootY: 0,
    torso: {}, head: {},
    armL: { x: 28 * D }, armR: { x: -28 * D },
    legL: { x: -22 * D }, legR: { x: 22 * D },
  },
  running: {
    rootY: 0.04,
    torso: { x: 14 * D }, head: { x: -10 * D },
    armL: { x: 62 * D }, armR: { x: -62 * D },
    legL: { x: -48 * D }, legR: { x: 38 * D },
    shinL: { x: 30 * D },
  },
  pointing: {
    rootY: 0,
    torso: { y: -8 * D }, head: { y: -10 * D },
    armL: { z: 4 * D }, armR: { x: -92 * D, z: -14 * D },
    legL: {}, legR: {},
  },
  hands_on_head: {
    rootY: 0,
    torso: {}, head: { x: 6 * D },
    armL: { x: -150 * D, z: 34 * D }, armR: { x: -150 * D, z: -34 * D },
    legL: {}, legR: {},
  },
  arms_crossed: {
    rootY: 0,
    torso: {}, head: {},
    armL: { x: -72 * D, z: 52 * D }, armR: { x: -72 * D, z: -52 * D },
    legL: {}, legR: {},
  },
  waving: {
    rootY: 0,
    torso: {}, head: { z: -4 * D },
    armL: { z: 6 * D }, armR: { x: -8 * D, z: -138 * D },
    legL: {}, legR: {},
  },
  shrug: {
    rootY: 0,
    torso: {}, head: { x: 4 * D },
    armL: { x: -34 * D, z: 46 * D }, armR: { x: -34 * D, z: -46 * D },
    legL: {}, legR: {},
  },
  sitting_floor: {
    rootY: -0.68,
    torso: { x: 8 * D }, head: {},
    armL: { x: -34 * D, z: 22 * D }, armR: { x: -34 * D, z: -22 * D },
    legL: { x: -92 * D, z: 10 * D }, legR: { x: -92 * D, z: -10 * D },
    shinL: { x: 24 * D }, shinR: { x: 24 * D },
  },
};

/** Proportions. Volontairement DIFFÉRENTES de l'avatar Roblox (cf. §10 du CdC) :
 *  tête plus petite par rapport au corps, torse en boîte et non en cylindre,
 *  jambes séparées et non un bloc unique. */
export const BODY = {
  // Ratio tête/corps de 38 % : c'est ce qui fait lire le personnage comme un
  // dessin plutôt que comme un mannequin. À 30 % (valeur précédente) la
  // silhouette était correcte mais fade.
  headSize: 0.56,
  // Les HAUTEURS ne bougent plus : la caméra vise `neckY + headSize / 2`, donc
  // y toucher décadre tous les gros plans déjà validés. Seules les largeurs et
  // les profondeurs ont été reprises, parce que la silhouette d'origine était
  // filiforme à côté des références : des membres trop fins sous une tête
  // large donnent une marionnette, pas un personnage de jeu en briques.
  torsoW: 0.50, torsoH: 0.44, torsoD: 0.29,
  armW: 0.150, armH: 0.205, armD: 0.165,
  legW: 0.180, legH: 0.235, legD: 0.195,
  shoulderY: 0.86,
  hipY: 0.47,
  neckY: 0.91,
  totalH: 1.47,
};
