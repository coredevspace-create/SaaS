import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mulberry32, seedFromString } from '@storybloc/shared';
import { Character, type MaterialKind } from './Character.tsx';
import { faceTexture } from './face.ts';
import { mat, plane, roundedBox, texMat } from './geo.ts';

/**
 * Les élèves d'arrière-plan.
 *
 * Le JSON d'exemple du cahier des charges demande `{ "ref": "extras", "count": 24 }`.
 * Pris au pied de la lettre, ça veut dire 24 personnages x ~11 meshes = 264 draw
 * calls par image, avec ombres, en rastérisation logicielle. C'est LE piège de
 * coût du projet.
 *
 * Mode 'instanced' (défaut) : 2 draw calls au total, quel que soit le nombre.
 * Mode 'naive' : les vrais personnages, pour chiffrer l'écart dans le bench.
 */

const PALETTE = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f', '#3fbcc4'];
const SKINS = ['#f0c39b', '#e8b89b', '#c98f63', '#8d5a3b', '#5e3a27'];
const HAIRS = ['#2b1b12', '#4a3426', '#6b4423', '#8a5a2b', '#141118', '#b07a3c'];

export const Extras: React.FC<{
  count: number;
  seed: string;
  mode?: 'instanced' | 'naive';
  kind?: MaterialKind;
  shadows?: boolean;
}> = ({ count, seed, mode = 'instanced', kind = 'lambert', shadows = false }) => {
  // Positions semées par le shot_id : identiques sur toutes les Lambdas.
  const slots = useMemo(() => {
    const rnd = mulberry32(seedFromString(seed));
    const out: { x: number; z: number; outfit: string; skin: string; hair: string; lean: number }[] = [];
    const cols = 6;
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      out.push({
        x: (col - (cols - 1) / 2) * 1.0 + (rnd() - 0.5) * 0.12,
        z: -1.6 - row * 1.25 + (rnd() - 0.5) * 0.1,
        outfit: PALETTE[Math.floor(rnd() * PALETTE.length)]!,
        skin: SKINS[Math.floor(rnd() * SKINS.length)]!,
        hair: HAIRS[Math.floor(rnd() * HAIRS.length)]!,
        lean: (rnd() - 0.5) * 0.18,
      });
    }
    return out;
  }, [count, seed]);

  if (mode === 'naive') {
    return (
      <>
        {slots.map((s, i) => (
          <Character
            key={i}
            style={{ name: `x${i}`, skin: s.skin, hair: 'short', hairColor: s.hair, outfitColor: s.outfit, glasses: false }}
            pose="seated"
            expression="neutral"
            position={[s.x, 0, s.z]}
            facing={s.lean}
            kind={kind}
            shadows={shadows}
          />
        ))}
      </>
    );
  }

  return <InstancedCrowd slots={slots} kind={kind} shadows={shadows} />;
};

const InstancedCrowd: React.FC<{
  slots: { x: number; z: number; outfit: string; skin: string; hair: string; lean: number }[];
  kind: MaterialKind;
  shadows: boolean;
}> = ({ slots, kind, shadows }) => {
  const torsos = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const hairs = useRef<THREE.InstancedMesh>(null);
  const faces = useRef<THREE.InstancedMesh>(null);
  const n = slots.length;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const one = new THREE.Vector3(1, 1, 1);
    slots.forEach((s, i) => {
      e.set(0, s.lean, 0);
      q.setFromEuler(e);

      m.compose(new THREE.Vector3(s.x, 0.50, s.z), q, one);
      torsos.current?.setMatrixAt(i, m);
      torsos.current?.setColorAt(i, c.set(s.outfit));

      m.compose(new THREE.Vector3(s.x, 0.92, s.z), q, one);
      heads.current?.setMatrixAt(i, m);
      heads.current?.setColorAt(i, c.set(s.skin));

      // La chevelure coiffe le cube et déborde derrière : c'est tout ce qu'on
      // voit d'un figurant filmé de dos, et c'est ce qui manquait.
      m.compose(new THREE.Vector3(s.x, 1.08, s.z - 0.02), q, one);
      hairs.current?.setMatrixAt(i, m);
      hairs.current?.setColorAt(i, c.set(s.hair));

      // Visage : un plan collé sur la face avant, tourné comme la tête.
      m.compose(new THREE.Vector3(s.x + Math.sin(s.lean) * 0.253, 0.92, s.z + Math.cos(s.lean) * 0.253), q, one);
      faces.current?.setMatrixAt(i, m);
    });
    for (const r of [torsos, heads, hairs, faces]) {
      if (!r.current) continue;
      r.current.instanceMatrix.needsUpdate = true;
      if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true;
    }
  }, [slots]);

  if (n === 0) return null;

  const f = kind === 'basic' ? 'flat' : 'matte';
  return (
    <group>
      <instancedMesh
        ref={torsos}
        args={[roundedBox(0.46, 0.44, 0.27, 0.06) as any, mat('#ffffff', f) as any, n]}
        castShadow={shadows}
        frustumCulled={false}
      />
      <instancedMesh
        ref={heads}
        args={[roundedBox(0.5, 0.5, 0.5, 0.095) as any, mat('#ffffff', f) as any, n]}
        castShadow={shadows}
        frustumCulled={false}
      />
      <instancedMesh
        ref={hairs}
        args={[roundedBox(0.53, 0.3, 0.55, 0.09) as any, mat('#ffffff', f) as any, n]}
        castShadow={shadows}
        frustumCulled={false}
      />
      {/* Tous les figurants portent le même visage neutre : une seule texture,
          donc un seul InstancedMesh. À cette distance la répétition ne se voit
          pas, l'absence de visage, si. */}
      <instancedMesh
        ref={faces}
        args={[plane(0.47, 0.47) as any, texMat(faceTexture('neutral')) as any, n]}
        frustumCulled={false}
      />
    </group>
  );
};
