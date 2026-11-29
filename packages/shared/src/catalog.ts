/**
 * Catalogue d'assets FERMÉ.
 *
 * C'est la seule source de vérité de ce que le moteur de rendu sait dessiner.
 * Ce fichier est injecté dans le prompt système de Claude (en cache) ET sert à
 * générer le schéma Zod de validation. Les deux ne peuvent donc pas divergerement :
 * si Claude invente un asset, la validation le rejette avant tout rendu.
 */

export const SETS = [
  'classroom_day',
  'bedroom_night',
  'corridor',
  'street_day',
] as const;

export const POSES = [
  'standing',
  'seated',
  'seated_slumped',
  'seated_hand_up',
  'walking',
  'running',
  'pointing',
  'hands_on_head',
  'arms_crossed',
  'waving',
  'shrug',
  'sitting_floor',
] as const;

export const EXPRESSIONS = [
  'neutral',
  'smile',
  'sleepy',
  'surprised',
  'sad',
  'dreamy',
  'angry',
  'worried',
] as const;

export const CAMERA_TYPES = [
  'wide',
  'medium',
  'close_up',
  'over_shoulder',
  'low_angle',
  'top_down',
] as const;

export const CAMERA_MOVES = ['static', 'push_in', 'pan', 'orbit'] as const;

export const CAMERA_TARGETS = ['hero', 'board', 'room', 'window', 'door'] as const;

export const ANNOTATIONS = ['circle', 'cross', 'arrow', 'hearts', 'question'] as const;

export const HAIRSTYLES = ['short', 'bob', 'ponytail', 'buzz', 'curly'] as const;

/** Durée plancher d'un plan : en dessous, l'œil ne suit plus (cf. §6 étape 5). */
export const MIN_SHOT_MS = 800;

/** Version du catalogue. Stockée sur chaque projet : un décor qui évolue ne doit
 *  pas changer le rendu d'un projet déjà livré. */
export const CATALOG_VERSION = 1;

export type Set = (typeof SETS)[number];
export type Pose = (typeof POSES)[number];
export type Expression = (typeof EXPRESSIONS)[number];
export type CameraType = (typeof CAMERA_TYPES)[number];
export type CameraMove = (typeof CAMERA_MOVES)[number];
export type CameraTarget = (typeof CAMERA_TARGETS)[number];
export type Annotation = (typeof ANNOTATIONS)[number];
export type Hairstyle = (typeof HAIRSTYLES)[number];
