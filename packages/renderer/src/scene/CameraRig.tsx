import React from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { cadrer, type Piece, type Sujet, type CameraMove, type CameraTarget, type CameraType } from '@storybloc/shared';

/**
 * La caméra est pilotée par la PROGRESSION DU PLAN, jamais par une horloge.
 *
 * C'est la condition du rendu distribué : la Lambda qui calcule les images
 * 120-150 doit placer la caméra exactement comme le ferait celle qui calcule
 * 0-30. Tout `delta`, `Date.now()` ou état accumulé casse les jointures entre
 * morceaux — et ça ne se voit qu'une fois la vidéo assemblée.
 *
 * Le CALCUL de cadrage lui-même n'est plus ici : il est dans
 * `packages/shared/src/framing.ts`, en arithmétique pure, pour être testable
 * sans lancer un rendu. Ce composant ne fait que lui donner la scène et
 * appliquer le résultat à la caméra Three.js.
 */

/** Points visés qui ne sont pas des personnages. */
const POINTS: Record<CameraTarget, [number, number, number]> = {
  hero: [0, 1.15, 0],
  board: [0, 1.9, 2.5],
  room: [0, 1.0, -1.5],
  window: [-6.4, 2.0, -2],
  door: [6.4, 1.4, 0.5],
};

/**
 * Volume de prise de vue du décor.
 *
 * Sans cette contrainte, un plan large place la caméra derrière le mur du
 * tableau (z = 4,7 pour un mur à z = 2,62) et filme le dos du décor.
 */
export const PIECE_CLASSE: Piece = {
  minX: -7.1, maxX: 7.1,
  minY: 0.35, maxY: 3.55,
  minZ: -8.6, maxZ: 2.15,
};

export const CameraRig: React.FC<{
  type: CameraType;
  target: CameraTarget;
  move: CameraMove;
  /** 0 → 1 sur la durée du plan. Seule source de temps autorisée ici. */
  progress: number;
  /** Le personnage visé, décrit par sa boîte englobante réelle. */
  sujet?: Sujet | null;
  /** Les autres personnages du plan, pour ne pas filmer à travers leur tête. */
  obstacles?: Sujet[];
  piece?: Piece;
  ratio?: number;
}> = ({ type, target, move, progress, sujet = null, obstacles = [], piece = PIECE_CLASSE, ratio = 1080 / 1920 }) => {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  const { pos, look, fov } = cadrer({
    type,
    target,
    move,
    progress,
    sujet,
    point: POINTS[target] ?? POINTS.hero,
    obstacles,
    piece,
    ratio,
  });

  cam.position.set(pos[0], pos[1], pos[2]);
  cam.fov = fov;
  cam.near = 0.1;
  cam.far = 60;
  cam.lookAt(look[0], look[1], look[2]);
  cam.updateProjectionMatrix();

  return null;
};
