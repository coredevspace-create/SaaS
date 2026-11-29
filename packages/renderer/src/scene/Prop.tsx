import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { staticFile } from 'remotion';

/**
 * Chargement d'un asset 3D externe — le chemin qui portera les packs sous
 * licence (décors, mobilier, accessoires).
 *
 * VÉRIFIÉ SUR LE SPIKE : `<ThreeCanvas>` enveloppe ses enfants dans un
 * `<Suspense>` dont le fallback appelle `delayRender()` et le libère au
 * démontage (voir SuspenseLoader de @remotion/three). Un chargement par
 * Suspense — ce que fait `useLoader` — est donc DÉJÀ ponté avec le mécanisme
 * d'attente de Remotion : pas d'images noires, sans code supplémentaire.
 *
 * ⚠ Cela ne vaut QU'À L'INTÉRIEUR du canvas. Tout ce qui se charge en dehors
 * (polices du calque de sous-titres, images HTML, audio) doit encore appeler
 * `delayRender()` / `continueRender()` explicitement, sinon Remotion
 * photographie l'image avant que ce soit prêt.
 */

let draco: DRACOLoader | null = null;

const extend = (loader: GLTFLoader) => {
  if (!draco) {
    draco = new DRACOLoader();
    // Les décodeurs Draco sont servis depuis public/ : aucun appel réseau
    // sortant depuis la Lambda, qui n'a pas forcément accès à Internet.
    draco.setDecoderPath(staticFile('draco/'));
  }
  loader.setDRACOLoader(draco);
};

export const Prop: React.FC<{
  src: string;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  shadows?: boolean;
  tint?: string;
}> = ({ src, position = [0, 0, 0], rotationY = 0, scale = 1, shadows = false, tint }) => {
  const gltf = useLoader(GLTFLoader, staticFile(src), extend);

  // `useLoader` met en cache par URL, mais une même scène ne peut pas être
  // ajoutée deux fois au graphe : on clone pour chaque instance.
  const object = useMemo(() => {
    const o = gltf.scene.clone(true);
    o.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = shadows;
      m.receiveShadow = shadows;
      if (tint) {
        const src = m.material as THREE.MeshStandardMaterial;
        const c = src.clone();
        c.color = new THREE.Color(tint);
        m.material = c;
      }
    });
    return o;
  }, [gltf, shadows, tint]);

  return <primitive object={object} position={position} rotation-y={rotationY} scale={scale} />;
};
