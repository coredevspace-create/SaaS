import React from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { interpolate } from 'remotion';
import type { CameraMove, CameraTarget, CameraType } from '@storybloc/shared';

/**
 * La caméra est pilotée par la PROGRESSION DU PLAN, jamais par une horloge.
 *
 * C'est la condition du rendu distribué : la Lambda qui calcule les images
 * 120-150 doit placer la caméra exactement comme le ferait celle qui calcule
 * 0-30. Tout `delta`, `Date.now()` ou état accumulé casse les jointures entre
 * morceaux — et ça ne se voit qu'une fois la vidéo assemblée.
 */

const TARGETS: Record<CameraTarget, [number, number, number]> = {
  hero: [0, 1.15, 0],
  board: [0, 1.9, 2.5],
  room: [0, 1.0, -1.5],
  window: [-6.4, 2.0, -2],
  door: [6.4, 1.4, 0.5],
};

/**
 * Cadrages calibrés pour le 9:16, pas pour le 16:9.
 *
 * `fov` est le champ VERTICAL : dans une image deux fois plus haute que large,
 * un fov de 40 est déjà serré. `height` est relative à la hauteur de visée,
 * qui dépend de la pose (un personnage assis a la tête 42 cm plus bas).
 */
const FRAMING: Record<CameraType, { dist: number; dy: number; side: number; fov: number }> = {
  wide:          { dist: 4.4,  dy: 1.30, side: 0.35, fov: 62 },
  medium:        { dist: 2.9,  dy: 0.55, side: 0.22, fov: 48 },
  close_up:      { dist: 2.05, dy: 0.10, side: 0.08, fov: 34 },
  over_shoulder: { dist: 1.55, dy: 0.36, side: 0.52, fov: 44 },
  low_angle:     { dist: 2.75, dy: -0.52, side: 0.18, fov: 50 },
  top_down:      { dist: 2.0,  dy: 3.60, side: 0.05, fov: 54 },
};

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Volume de prise de vue du décor.
 *
 * Sans cette contrainte, un plan large place la caméra derrière le mur du
 * tableau (z = 4,7 pour un mur à z = 2,62) et filme le dos du décor. Tant que
 * le tableau était un simple plan, la face arrière était invisible et le bug
 * passait inaperçu ; dès qu'il est devenu un volume, l'image est devenue brune.
 *
 * Chaque décor devra déclarer ses bornes dans le catalogue d'assets : c'est à
 * cette condition que Claude peut choisir n'importe quel type de plan sans
 * jamais produire une image hors décor.
 */
const ROOM = {
  minX: -7.1, maxX: 7.1,
  minY: 0.35, maxY: 3.55,
  minZ: -8.6, maxZ: 2.15,
};

const clampToRoom = (p: THREE.Vector3) => {
  p.x = Math.min(ROOM.maxX, Math.max(ROOM.minX, p.x));
  p.y = Math.min(ROOM.maxY, Math.max(ROOM.minY, p.y));
  p.z = Math.min(ROOM.maxZ, Math.max(ROOM.minZ, p.z));
  return p;
};

export const CameraRig: React.FC<{
  type: CameraType;
  target: CameraTarget;
  move: CameraMove;
  /** 0 → 1 sur la durée du plan. Seule source de temps autorisée ici. */
  progress: number;
  heroPos?: [number, number, number];
  /** Hauteur réelle de la tête du héros, calculée depuis sa pose. */
  heroHeadY?: number;
}> = ({ type, target, move, progress, heroPos, heroHeadY = 1.15 }) => {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const f = FRAMING[type];

  const look =
    target === 'hero' && heroPos
      ? new THREE.Vector3(heroPos[0], heroHeadY, heroPos[2])
      : new THREE.Vector3(...TARGETS[target]);

  let dist = f.dist;
  // La caméra se place par rapport à la hauteur VISÉE, pas en absolu.
  let height = look.y + f.dy;
  let side = f.side;
  let orbit = 0;

  switch (move) {
    case 'push_in':
      dist = interpolate(progress, [0, 1], [f.dist, f.dist * 0.78], { extrapolateRight: 'clamp' });
      break;
    case 'pan':
      side = interpolate(progress, [0, 1], [f.side - 0.45, f.side + 0.45], { extrapolateRight: 'clamp' });
      break;
    case 'orbit':
      orbit = interpolate(progress, [0, 1], [-0.17, 0.17], { extrapolateRight: 'clamp' });
      break;
    case 'static':
      // Flottement minuscule : sans lui l'image paraît morte. Déterministe,
      // car fonction de la seule progression.
      height = look.y + f.dy + Math.sin(progress * Math.PI * 2) * 0.012;
      break;
  }

  const pos = new THREE.Vector3();

  if (type === 'top_down') {
    pos.set(look.x + side, height, look.z + 0.6);
  } else if (type === 'over_shoulder' && heroPos) {
    // Juste derrière la tête du personnage, qui regarde la cible.
    const behind = new THREE.Vector3(heroPos[0] - look.x, 0, heroPos[2] - look.z);
    if (behind.lengthSq() < 1e-6) behind.set(0, 0, -1);
    behind.normalize().applyAxisAngle(UP, orbit);
    // On recule derrière la tête du héros et on se décale latéralement : c'est
    // ce décalage qui met l'épaule dans le cadre. Sans lui, ce n'est plus un
    // plan "par-dessus l'épaule", juste un plan de la cible.
    pos.copy(new THREE.Vector3(heroPos[0], heroHeadY + f.dy, heroPos[2])).addScaledVector(behind, dist);
    pos.x += side;
  } else {
    // Côté d'où l'on filme : la classe est en -Z, le tableau en +Z.
    // On filme donc le tableau depuis -Z, et tout le reste depuis +Z.
    const base = target === 'board' ? Math.PI : 0;
    const dir = new THREE.Vector3(Math.sin(base), 0, Math.cos(base)).applyAxisAngle(UP, orbit);
    pos.copy(look).addScaledVector(dir, dist);
    pos.y = height;
    pos.x += side;
  }

  cam.position.copy(clampToRoom(pos));
  cam.fov = f.fov;
  cam.near = 0.1;
  cam.far = 60;
  cam.lookAt(look);
  cam.updateProjectionMatrix();

  return null;
};
