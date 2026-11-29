import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mulberry32, seedFromString } from '@storybloc/shared';
import type { MaterialKind } from './Character.tsx';
import { boardTexture } from './board.ts';

/**
 * Décor salle de classe, procédural.
 *
 * En production ce sera un GLB compressé Draco + delayRender(). Ici il est
 * procédural pour que le bench mesure le coût de rastérisation PUR, sans que le
 * chargement d'asset ne pollue la mesure. La géométrie est volontairement du
 * même ordre qu'un décor réel : sol, 3 murs, plafond, tableau, 18 pupitres
 * instanciés, 4 néons.
 */

export const Classroom: React.FC<{
  kind?: MaterialKind;
  shadows?: boolean;
  boardIllustration?: string | null;
}> = ({ kind = 'lambert', shadows = false, boardIllustration = null }) => {
  const M = kind === 'basic' ? 'meshBasicMaterial' : kind === 'standard' ? 'meshStandardMaterial' : 'meshLambertMaterial';
  return (
    <group>
      {/* sol carrelé : une seule texture répétée, pas 100 quads */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -2]} receiveShadow={shadows}>
        <planeGeometry args={[16, 18]} />
        {React.createElement(M, { color: '#cfc4b4' })}
      </mesh>
      {/* mur du fond + tableau */}
      <mesh position={[0, 3.4, 2.6]} rotation-y={Math.PI}>
        <planeGeometry args={[16, 9]} />
        {React.createElement(M, { color: '#e6ddcd' })}
      </mesh>
      <mesh position={[0, 1.9, 2.55]} rotation-y={Math.PI} receiveShadow={shadows}>
        <planeGeometry args={[5.2, 2.3]} />
        {React.createElement(M, { color: '#2f4f41' })}
      </mesh>
      {boardIllustration && (
        <mesh position={[0, 1.9, 2.52]} rotation-y={Math.PI}>
          <planeGeometry args={[4.4, 1.9]} />
          <meshBasicMaterial map={boardTexture(boardIllustration)} toneMapped={false} />
        </mesh>
      )}
      {/* murs latéraux */}
      <mesh position={[-7.9, 3.4, -2]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[18, 9]} />
        {React.createElement(M, { color: '#ded4c3' })}
      </mesh>
      <mesh position={[7.9, 3.4, -2]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[18, 9]} />
        {React.createElement(M, { color: '#ded4c3' })}
      </mesh>
      {/* plafond */}
      <mesh rotation-x={Math.PI / 2} position={[0, 3.9, -2]}>
        <planeGeometry args={[16, 18]} />
        {React.createElement(M, { color: '#f2ece0' })}
      </mesh>

      <mesh position={[0, 3.4, -9.4]}>
        <planeGeometry args={[16, 9]} />
        {React.createElement(M, { color: '#ded4c3' })}
      </mesh>

      <Desks kind={kind} shadows={shadows} />

      <ambientLight intensity={kind === 'basic' ? 1 : 0.62} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.05}
        castShadow={shadows}
        shadow-mapSize-width={shadows ? 1024 : 0}
        shadow-mapSize-height={shadows ? 1024 : 0}
      />
      <directionalLight position={[-5, 4, -3]} intensity={0.3} />
    </group>
  );
};

/** 18 pupitres = 2 draw calls (plateaux + piétements), pas 36 meshes. */
const Desks: React.FC<{ kind: MaterialKind; shadows: boolean }> = ({ kind, shadows }) => {
  const tops = useRef<THREE.InstancedMesh>(null);
  const legs = useRef<THREE.InstancedMesh>(null);
  const COLORS = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f'];

  const slots = useMemo(() => {
    const rnd = mulberry32(seedFromString('desks_classroom_day'));
    const out: { x: number; z: number; color: string; rot: number }[] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        out.push({
          x: (col - 2.5) * 1.0,
          z: -1.6 - row * 1.25,
          color: COLORS[Math.floor(rnd() * COLORS.length)]!,
          rot: (rnd() - 0.5) * 0.06,
        });
      }
    }
    return out;
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    slots.forEach((s, i) => {
      q.setFromEuler(new THREE.Euler(0, s.rot, 0));
      m.compose(new THREE.Vector3(s.x, 0.62, s.z + 0.52), q, new THREE.Vector3(1, 1, 1));
      tops.current?.setMatrixAt(i, m);
      tops.current?.setColorAt(i, c.set(s.color));
      m.compose(new THREE.Vector3(s.x, 0.3, s.z + 0.52), q, new THREE.Vector3(1, 1, 1));
      legs.current?.setMatrixAt(i, m);
      legs.current?.setColorAt(i, c.set('#9aa0a6'));
    });
    [tops, legs].forEach((r) => {
      if (!r.current) return;
      r.current.instanceMatrix.needsUpdate = true;
      if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
    });
  }, [slots]);

  const Mat = kind === 'basic' ? <meshBasicMaterial /> : <meshLambertMaterial />;

  return (
    <group>
      <instancedMesh ref={tops} args={[undefined as any, undefined as any, slots.length]} castShadow={shadows} frustumCulled={false}>
        <boxGeometry args={[0.78, 0.06, 0.52]} />
        {Mat}
      </instancedMesh>
      <instancedMesh ref={legs} args={[undefined as any, undefined as any, slots.length]} frustumCulled={false}>
        <boxGeometry args={[0.66, 0.58, 0.4]} />
        {kind === 'basic' ? <meshBasicMaterial /> : <meshLambertMaterial />}
      </instancedMesh>
    </group>
  );
};
