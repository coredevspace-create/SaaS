import React from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import type { SortieCadrage } from '@storybloc/shared';

/**
 * La caméra est pilotée par la PROGRESSION DU PLAN, jamais par une horloge.
 *
 * C'est la condition du rendu distribué : la Lambda qui calcule les images
 * 120-150 doit placer la caméra exactement comme le ferait celle qui calcule
 * 0-30. Tout `delta`, `Date.now()` ou état accumulé casse les jointures entre
 * morceaux — et ça ne se voit qu'une fois la vidéo assemblée.
 *
 * Le CALCUL de cadrage n'est pas ici : il est dans `@storybloc/shared`, en
 * arithmétique pure, pour être testable sans lancer un rendu et pour que les
 * sous-titres lisent exactement le même résultat. Ce composant ne fait que
 * l'appliquer à la caméra Three.js.
 */
export const CameraRig: React.FC<{ cadrage: SortieCadrage }> = ({ cadrage }) => {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { pos, look, fov } = cadrage;

  cam.position.set(pos[0], pos[1], pos[2]);
  cam.fov = fov;
  cam.near = 0.1;
  cam.far = 60;
  cam.lookAt(look[0], look[1], look[2]);
  cam.updateProjectionMatrix();

  return null;
};
