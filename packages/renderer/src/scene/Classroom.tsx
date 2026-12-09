import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mulberry32, seedFromString } from '@storybloc/shared';
import type { MaterialKind } from './Character.tsx';
import { boardTexture } from './board.ts';
import { mat, plane, roundedBox, shade, texMat, type Finish } from './geo.ts';
import { booksTex, clockTex, floorTex, posterTex, windowTex } from './textures.ts';
import { Prop } from './Prop.tsx';

/**
 * Décor salle de classe.
 *
 * Deux contraintes découvertes au spike et absentes du cahier des charges :
 *
 * 1. EN 9:16, IL FAUT MEUBLER EN HAUTEUR. Un plan large remplit 40 % de
 *    l'image avec le haut des murs. Un décor pensé en 16:9 gaspille la moitié
 *    du cadre vertical. D'où les affiches, fenêtres, horloge, étagères et
 *    néons : ils existent pour occuper le tiers supérieur.
 *
 * 2. ON PEUT SE LE PAYER. Le bench a mesuré +2,5 % de coût pour 264 meshes au
 *    lieu de 2 : la géométrie est quasi gratuite en rastérisation logicielle.
 *    Ce qui coûte, c'est le travail par pixel (ombres +33 %, PBR +26 %).
 */

const finishOf = (k: MaterialKind): Finish => (k === 'basic' ? 'flat' : k === 'standard' ? 'soft' : 'matte');

export const Classroom: React.FC<{
  kind?: MaterialKind;
  shadows?: boolean;
  boardIllustration?: string | null;
}> = ({ kind = 'lambert', shadows = false, boardIllustration = null }) => {
  const f = finishOf(kind);
  const WALL = '#efe2c4';
  const WALL_D = shade(WALL, -0.08);

  return (
    <group>
      {/* ---- coque ---- */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -2]} receiveShadow={shadows} geometry={plane(16, 18)} material={texMat(floorTex(), false)} />
      <mesh rotation-x={Math.PI / 2} position={[0, 3.9, -2]} geometry={plane(16, 18)} material={mat('#fbf6e9', f)} />
      <mesh position={[0, 3.4, 2.62]} rotation-y={Math.PI} geometry={plane(16, 9)} material={mat(WALL, f)} />
      <mesh position={[0, 3.4, -9.4]} geometry={plane(16, 9)} material={mat(WALL_D, f)} />
      <mesh position={[-7.9, 3.4, -2]} rotation-y={Math.PI / 2} geometry={plane(18, 9)} material={mat(WALL_D, f)} />
      <mesh position={[7.9, 3.4, -2]} rotation-y={-Math.PI / 2} geometry={plane(18, 9)} material={mat(WALL, f)} />
      {/* plinthes : une ligne sombre en bas de mur suffit à "finir" la pièce */}
      <mesh position={[0, 0.09, 2.58]} rotation-y={Math.PI} geometry={plane(16, 0.18)} material={mat('#9b8e7c', f)} />

      {/* ---- tableau ---- */}
      <mesh position={[0, 1.95, 2.52]} rotation-y={Math.PI} castShadow={shadows} geometry={roundedBox(5.4, 2.5, 0.12, 0.04)} material={mat('#8a6a4a', f)} />
      <mesh position={[0, 1.95, 2.44]} rotation-y={Math.PI} geometry={plane(5.1, 2.22)} material={mat('#2f4f41', f)} />
      {boardIllustration && (
        <mesh position={[0, 1.95, 2.42]} rotation-y={Math.PI} geometry={plane(4.3, 1.85)} material={texMat(boardTexture(boardIllustration), false)} />
      )}
      {/* rebord à craie */}
      <mesh position={[0, 0.74, 2.38]} castShadow={shadows} geometry={roundedBox(5.2, 0.08, 0.16, 0.02)} material={mat('#a37f58', f)} />

      {/* ---- habillage du tiers supérieur ---- */}
      <mesh position={[-3.5, 3.0, 2.5]} rotation-y={Math.PI} geometry={plane(1.0, 1.38)} material={texMat(posterTex(0), false)} />
      <mesh position={[3.5, 3.05, 2.5]} rotation-y={Math.PI} geometry={plane(1.0, 1.38)} material={texMat(posterTex(1), false)} />
      <mesh position={[2.3, 3.3, 2.5]} rotation-y={Math.PI} geometry={plane(0.62, 0.62)} material={texMat(clockTex(), false)} />
      <mesh position={[-5.3, 2.9, 2.5]} rotation-y={Math.PI} geometry={plane(1.0, 1.38)} material={texMat(posterTex(2), false)} />

      {/* fenêtres du mur gauche : la source lumineuse qu'on voit à l'image */}
      {[0.4, -2.2, -4.8].map((z, i) => (
        <group key={i} position={[-7.84, 2.25, z]} rotation-y={Math.PI / 2}>
          <mesh geometry={roundedBox(2.0, 2.3, 0.1, 0.03)} material={mat('#f6f2e8', f)} />
          <mesh position={[0, 0, 0.07]} geometry={plane(1.72, 2.02)} material={texMat(windowTex(), false)} />
          <mesh position={[0, 0, 0.09]} geometry={roundedBox(0.07, 2.02, 0.02, 0.01)} material={mat('#f6f2e8', f)} />
        </group>
      ))}

      {/* étagère à livres, mur droit */}
      <group position={[7.82, 1.5, -3.0]} rotation-y={-Math.PI / 2}>
        <mesh castShadow={shadows} geometry={roundedBox(3.0, 0.1, 0.5, 0.02)} material={mat('#8a6a4a', f)} />
        <mesh position={[0, 0.42, 0]} geometry={plane(2.9, 0.72)} material={texMat(booksTex(), false)} />
        <mesh position={[0, 1.1, 0]} castShadow={shadows} geometry={roundedBox(3.0, 0.1, 0.5, 0.02)} material={mat('#8a6a4a', f)} />
        <mesh position={[0, 1.52, 0]} geometry={plane(2.9, 0.72)} material={texMat(booksTex(), false)} />
      </group>

      {/* néons */}
      {[-0.5, -4.5].map((z, i) => (
        <mesh key={i} position={[0, 3.82, z]} geometry={roundedBox(4.2, 0.1, 0.42, 0.03)} material={mat('#fdfaf0', 'flat')} />
      ))}

      {/* ---- mur du fond ----
          C'est lui que voit le plan large (la caméra filme depuis le tableau
          vers la classe). Le laisser nu, c'est 40 % du cadre vertical vide :
          le défaut le plus visible du premier rendu. */}
      <group position={[0, 0, -9.3]}>
        {[-5.2, -4.5, -3.8, -3.1].map((x, i) => (
          <Prop key={i} src="models/spike/locker.glb" position={[x, 0, 0.25]} shadows={shadows}
                tint={['#3a60a0', '#2f7a58', '#3a60a0', '#8a4a3a'][i]} />
        ))}
        {/* porte */}
        <mesh position={[3.9, 1.08, 0.2]} castShadow={shadows} geometry={roundedBox(1.15, 2.16, 0.12, 0.03)} material={mat('#9a6f4a', f)} />
        <mesh position={[4.32, 1.05, 0.29]} geometry={roundedBox(0.09, 0.09, 0.07, 0.02)} material={mat('#d9c48a', f)} />
        {/* carte murale et affiche */}
        <mesh position={[0.6, 2.25, 0.16]} geometry={plane(2.3, 1.55)} material={texMat(windowTex(), false)} />
        <mesh position={[-1.6, 2.4, 0.16]} geometry={plane(1.0, 1.38)} material={texMat(posterTex(1), false)} />
        <mesh position={[2.9, 2.5, 0.16]} geometry={plane(0.62, 0.62)} material={texMat(clockTex(), false)} />
        {/* plinthe */}
        <mesh position={[0, 0.09, 0.16]} geometry={plane(16, 0.18)} material={mat('#9b8e7c', f)} />
      </group>

      <Desks kind={kind} shadows={shadows} />

      {/* ---- éclairage 3 points ----
          Clé chaude venant des fenêtres (gauche), remplissage froid à droite,
          contre-jour discret derrière. C'est le contraste chaud/froid qui
          donne du volume à des aplats. */}
      <ambientLight intensity={kind === 'basic' ? 1 : 0.34} color="#cfd9ee" />
      <directionalLight
        position={[-7, 6.5, 2]}
        intensity={1.75}
        color="#ffe2b0"
        castShadow={shadows}
        shadow-mapSize-width={shadows ? 1024 : 0}
        shadow-mapSize-height={shadows ? 1024 : 0}
        shadow-camera-left={-9} shadow-camera-right={9}
        shadow-camera-top={9} shadow-camera-bottom={-9}
        shadow-camera-far={28}
        shadow-bias={-0.0012}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[6, 4.5, -2]} intensity={0.55} color="#a9c6ea" />
      <directionalLight position={[0, 3, -8]} intensity={0.22} color="#ffffff" />
    </group>
  );
};

/** 18 pupitres instanciés. Les sièges aussi : ça peuple sans rien coûter. */
const Desks: React.FC<{ kind: MaterialKind; shadows: boolean }> = ({ kind, shadows }) => {
  const tops = useRef<THREE.InstancedMesh>(null);
  const legs = useRef<THREE.InstancedMesh>(null);
  const COLORS = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f'];

  const slots = useMemo(() => {
    const rnd = mulberry32(seedFromString('desks_classroom_day'));
    const out: { x: number; z: number; color: string; rot: number }[] = [];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 6; col++)
        out.push({
          x: (col - 2.5) * 1.0,
          z: -1.6 - row * 1.25,
          color: COLORS[Math.floor(rnd() * COLORS.length)]!,
          rot: (rnd() - 0.5) * 0.06,
        });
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

  const f = kind === 'basic' ? 'flat' : 'matte';
  return (
    <group>
      <instancedMesh ref={tops} args={[roundedBox(0.8, 0.07, 0.54, 0.02) as any, mat('#ffffff', f) as any, slots.length]} castShadow={shadows} receiveShadow={shadows} frustumCulled={false} />
      <instancedMesh ref={legs} args={[roundedBox(0.66, 0.58, 0.42, 0.03) as any, mat('#ffffff', f) as any, slots.length]} castShadow={shadows} frustumCulled={false} />
    </group>
  );
};
