import { CORPS, POSE_ROOT_Y, type Pose } from '@storybloc/shared';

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

/**
 * `rootY` n'est pas écrit ici : il vient de POSE_ROOT_Y, dans le paquet
 * partagé, parce que le calcul de cadrage en a besoin sans charger Three.js.
 * Deux copies auraient divergé au premier ajustement de pose, et le symptôme
 * aurait été un gros plan décadré, pas une erreur.
 */
export const POSE_RIG: Record<Pose, PoseRig> = {
  standing: {
    rootY: POSE_ROOT_Y.standing,
    torso: {}, head: {},
    armL: { z: 4 * D }, armR: { z: -4 * D },
    legL: {}, legR: {},
  },
  seated: {
    rootY: POSE_ROOT_Y.seated,
    torso: {}, head: {},
    armL: { x: -15 * D, z: 6 * D }, armR: { x: -15 * D, z: -6 * D },
    legL: { x: -85 * D }, legR: { x: -85 * D },
    shinL: { x: 85 * D }, shinR: { x: 85 * D },
  },
  seated_slumped: {
    rootY: POSE_ROOT_Y.seated_slumped,
    torso: { x: 16 * D }, head: { x: 14 * D },
    armL: { x: -28 * D, z: 10 * D }, armR: { x: -28 * D, z: -10 * D },
    legL: { x: -80 * D }, legR: { x: -78 * D },
    shinL: { x: 72 * D }, shinR: { x: 70 * D },
  },
  seated_hand_up: {
    rootY: POSE_ROOT_Y.seated_hand_up,
    torso: { x: -4 * D }, head: { x: -6 * D },
    armL: { x: -15 * D, z: 6 * D }, armR: { x: -165 * D, z: -12 * D },
    legL: { x: -85 * D }, legR: { x: -85 * D },
    shinL: { x: 85 * D }, shinR: { x: 85 * D },
  },
  walking: {
    rootY: POSE_ROOT_Y.walking,
    torso: {}, head: {},
    armL: { x: 28 * D }, armR: { x: -28 * D },
    legL: { x: -22 * D }, legR: { x: 22 * D },
  },
  running: {
    rootY: POSE_ROOT_Y.running,
    torso: { x: 14 * D }, head: { x: -10 * D },
    armL: { x: 62 * D }, armR: { x: -62 * D },
    legL: { x: -48 * D }, legR: { x: 38 * D },
    shinL: { x: 30 * D },
  },
  pointing: {
    rootY: POSE_ROOT_Y.pointing,
    torso: { y: -8 * D }, head: { y: -10 * D },
    armL: { z: 4 * D }, armR: { x: -92 * D, z: -14 * D },
    legL: {}, legR: {},
  },
  hands_on_head: {
    rootY: POSE_ROOT_Y.hands_on_head,
    torso: {}, head: { x: 6 * D },
    armL: { x: -150 * D, z: 34 * D }, armR: { x: -150 * D, z: -34 * D },
    legL: {}, legR: {},
  },
  arms_crossed: {
    rootY: POSE_ROOT_Y.arms_crossed,
    torso: {}, head: {},
    armL: { x: -72 * D, z: 52 * D }, armR: { x: -72 * D, z: -52 * D },
    legL: {}, legR: {},
  },
  waving: {
    rootY: POSE_ROOT_Y.waving,
    torso: {}, head: { z: -4 * D },
    armL: { z: 6 * D }, armR: { x: -8 * D, z: -138 * D },
    legL: {}, legR: {},
  },
  shrug: {
    rootY: POSE_ROOT_Y.shrug,
    torso: {}, head: { x: 4 * D },
    armL: { x: -34 * D, z: 46 * D }, armR: { x: -34 * D, z: -46 * D },
    legL: {}, legR: {},
  },
  sitting_floor: {
    rootY: POSE_ROOT_Y.sitting_floor,
    torso: { x: 8 * D }, head: {},
    armL: { x: -34 * D, z: 22 * D }, armR: { x: -34 * D, z: -22 * D },
    legL: { x: -92 * D, z: 10 * D }, legR: { x: -92 * D, z: -10 * D },
    shinL: { x: 24 * D }, shinR: { x: 24 * D },
  },
};

/** Proportions. Volontairement DIFFÉRENTES de l'avatar Roblox (cf. §10 du CdC) :
 *  tête plus petite par rapport au corps, torse en boîte et non en cylindre,
 *  jambes séparées et non un bloc unique. */
/**
 * Les mesures du corps vivent dans `@storybloc/shared` (CORPS) : le cadrage et
 * ses tests en ont besoin sans charger Three.js. Ici on ne fait que le
 * ré-exporter sous son ancien nom, pour ne pas réécrire tous les appels.
 */
export const BODY = CORPS;
