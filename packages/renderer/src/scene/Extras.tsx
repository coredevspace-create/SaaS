import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CORPS, POSE_ROOT_Y, mulberry32, seedFromString, type Expression } from '@storybloc/shared';
import { Character, type MaterialKind } from './Character.tsx';
import { faceTexture } from './face.ts';
import { mat, plane, roundedBox, texMat } from './geo.ts';

/**
 * Les élèves d'arrière-plan.
 *
 * Le JSON d'exemple du cahier des charges demande `{ "ref": "extras", "count": 24 }`.
 * Pris au pied de la lettre, ça veut dire 24 personnages x ~14 meshes = 336 draw
 * calls par image, avec ombres, en rastérisation logicielle. C'est LE piège de
 * coût du projet.
 *
 * Mode 'instanced' (défaut) : huit draw calls au total, quel que soit le
 * nombre de figurants. Mode 'naive' : les vrais personnages, pour chiffrer
 * l'écart dans le bench.
 *
 * CE QUI A CHANGÉ, ET POURQUOI
 *
 * La version précédente tirait trois couleurs au hasard et s'arrêtait là.
 * Résultat à l'image : des paires de jumeaux côte à côte au premier rang, que
 * l'œil repère immédiatement parce qu'ils sont alignés. Deux ajouts le
 * corrigent — trois silhouettes de chevelure et deux visages, ce qui multiplie
 * par six le nombre de figurants distincts, et une passe de réparation qui
 * interdit à deux VOISINS de partager la même combinaison.
 */

const PALETTE = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f', '#3fbcc4', '#f08a3c', '#5a6b8c'];
const SKINS = ['#f0c39b', '#e8b89b', '#c98f63', '#8d5a3b', '#5e3a27', '#ffdbac'];
const HAIRS = ['#2b1b12', '#4a3426', '#6b4423', '#8a5a2b', '#141118', '#b07a3c', '#d9a441'];
/** Trois silhouettes de chevelure : plate, volumineuse, et longue dans le dos. */
const COIFFES = 3;
const VISAGES: Expression[] = ['neutral', 'smile'];

const COLS = 6;

/** Les figurants sont assis : leur hauteur se déduit du corps réel et de la
 *  pose assise, pas de constantes réglées à l'œil qui dérivent au premier
 *  changement de proportions. */
const ROOT = POSE_ROOT_Y.seated;
const Y_TORSE = ROOT + CORPS.hipY + CORPS.torsoH / 2;
const Y_TETE = ROOT + CORPS.neckY + CORPS.headSize / 2;

interface Slot {
  x: number;
  z: number;
  outfit: string;
  skin: string;
  hair: string;
  coiffe: number;
  visage: number;
  lean: number;
}

/** Ce qui rend deux figurants identiques à l'œil. */
const signature = (s: Slot) => `${s.outfit}|${s.skin}|${s.hair}|${s.coiffe}|${s.visage}`;

function placer(count: number, seed: string): Slot[] {
  const rnd = mulberry32(seedFromString(seed));
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;

  const out: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const base = {
      x: (col - (COLS - 1) / 2) * 1.0 + (rnd() - 0.5) * 0.12,
      z: -1.6 - row * 1.25 + (rnd() - 0.5) * 0.1,
      lean: (rnd() - 0.5) * 0.18,
    };

    // Les voisins à éviter : celui de gauche sur la même rangée, et celui
    // juste devant. Ce sont les deux seuls que l'œil compare, parce qu'ils
    // sont alignés dans le cadre.
    const voisins = [col > 0 ? out[i - 1] : undefined, out[i - COLS]].filter(Boolean) as Slot[];
    const interdits = new Set(voisins.map(signature));

    let slot: Slot = { ...base, outfit: pick(PALETTE), skin: pick(SKINS), hair: pick(HAIRS), coiffe: Math.floor(rnd() * COIFFES), visage: Math.floor(rnd() * VISAGES.length) };
    // Huit essais suffisent très largement : le tirage compte 9 × 6 × 7 × 3 × 2
    // combinaisons, et il n'y a jamais plus de deux voisins à éviter.
    for (let essai = 0; essai < 8 && interdits.has(signature(slot)); essai++) {
      slot = { ...base, outfit: pick(PALETTE), skin: pick(SKINS), hair: pick(HAIRS), coiffe: Math.floor(rnd() * COIFFES), visage: Math.floor(rnd() * VISAGES.length) };
    }
    out.push(slot);
  }
  return out;
}

export const Extras: React.FC<{
  count: number;
  seed: string;
  mode?: 'instanced' | 'naive';
  kind?: MaterialKind;
  shadows?: boolean;
}> = ({ count, seed, mode = 'instanced', kind = 'lambert', shadows = false }) => {
  // Positions semées par le shot_id : identiques sur toutes les Lambdas.
  const slots = useMemo(() => placer(count, seed), [count, seed]);

  if (mode === 'naive') {
    return (
      <>
        {slots.map((s, i) => (
          <Character
            key={i}
            style={{
              name: `x${i}`, skin: s.skin, hair: 'short', hairColor: s.hair, outfitColor: s.outfit,
              glasses: false, outfit: 'tshirt', accessory: 'none', lashes: false, lipstick: false,
            }}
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

/** Les trois silhouettes de chevelure : [largeur, hauteur, profondeur, dy, dz]. */
const COIFFE_GEO: [number, number, number, number, number][] = [
  [1.1, 0.42, 1.12, 0.3, -0.03],  // plate, plaquée sur le crâne
  [1.22, 0.62, 1.24, 0.36, -0.05], // volumineuse
  [1.14, 1.1, 0.6, 0.06, -0.4],    // longue, qui tombe dans le dos
];

const InstancedCrowd: React.FC<{
  slots: Slot[];
  kind: MaterialKind;
  shadows: boolean;
}> = ({ slots, kind, shadows }) => {
  const torsos = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const coiffes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const faces = useRef<(THREE.InstancedMesh | null)[]>([]);
  const n = slots.length;

  // Combien de figurants par silhouette de chevelure et par visage : chaque
  // InstancedMesh doit être dimensionné avant d'être rempli.
  const parCoiffe = useMemo(
    () => COIFFE_GEO.map((_, k) => slots.filter((s) => s.coiffe === k).length),
    [slots],
  );
  const parVisage = useMemo(
    () => VISAGES.map((_, k) => slots.filter((s) => s.visage === k).length),
    [slots],
  );

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const one = new THREE.Vector3(1, 1, 1);
    const curseurCoiffe = COIFFE_GEO.map(() => 0);
    const curseurVisage = VISAGES.map(() => 0);

    slots.forEach((s, i) => {
      e.set(0, s.lean, 0);
      q.setFromEuler(e);

      m.compose(new THREE.Vector3(s.x, Y_TORSE, s.z), q, one);
      torsos.current?.setMatrixAt(i, m);
      torsos.current?.setColorAt(i, c.set(s.outfit));

      m.compose(new THREE.Vector3(s.x, Y_TETE, s.z), q, one);
      heads.current?.setMatrixAt(i, m);
      heads.current?.setColorAt(i, c.set(s.skin));

      // La chevelure coiffe le cube et déborde derrière : c'est tout ce qu'on
      // voit d'un figurant filmé de dos, et c'est ce qui manquait.
      const g = COIFFE_GEO[s.coiffe]!;
      const mesh = coiffes.current[s.coiffe];
      const k = curseurCoiffe[s.coiffe]!;
      m.compose(
        new THREE.Vector3(
          s.x + Math.sin(s.lean) * CORPS.headSize * g[4],
          Y_TETE + CORPS.headSize * g[3],
          s.z + Math.cos(s.lean) * CORPS.headSize * g[4],
        ),
        q,
        one,
      );
      mesh?.setMatrixAt(k, m);
      mesh?.setColorAt(k, c.set(s.hair));
      curseurCoiffe[s.coiffe] = k + 1;

      // Visage : un plan collé sur la face avant, tourné comme la tête.
      const devant = CORPS.headSize / 2 + 0.004;
      const vm = faces.current[s.visage];
      const vk = curseurVisage[s.visage]!;
      m.compose(
        new THREE.Vector3(s.x + Math.sin(s.lean) * devant, Y_TETE, s.z + Math.cos(s.lean) * devant),
        q,
        one,
      );
      vm?.setMatrixAt(vk, m);
      curseurVisage[s.visage] = vk + 1;
    });

    for (const r of [torsos.current, heads.current, ...coiffes.current, ...faces.current]) {
      if (!r) continue;
      r.instanceMatrix.needsUpdate = true;
      if (r.instanceColor) r.instanceColor.needsUpdate = true;
    }
  }, [slots]);

  if (n === 0) return null;

  const f = kind === 'basic' ? 'flat' : 'matte';
  const s = CORPS.headSize;
  return (
    <group>
      <instancedMesh
        ref={torsos}
        args={[roundedBox(CORPS.torsoW, CORPS.torsoH, CORPS.torsoD, 0.06) as any, mat('#ffffff', f) as any, n]}
        castShadow={shadows}
        frustumCulled={false}
      />
      <instancedMesh
        ref={heads}
        args={[roundedBox(s, s, s, 0.09) as any, mat('#ffffff', f) as any, n]}
        castShadow={shadows}
        frustumCulled={false}
      />
      {COIFFE_GEO.map((g, k) =>
        parCoiffe[k] ? (
          <instancedMesh
            key={k}
            ref={(el) => { coiffes.current[k] = el; }}
            args={[roundedBox(s * g[0], s * g[1], s * g[2], 0.07) as any, mat('#ffffff', f) as any, parCoiffe[k]!]}
            castShadow={shadows}
            frustumCulled={false}
          />
        ) : null,
      )}
      {/* Deux visages suffisent : à cette distance l'œil ne lit qu'une bouche
          ouverte ou fermée, mais une classe entière au MÊME visage se voit. */}
      {VISAGES.map((expr, k) =>
        parVisage[k] ? (
          <instancedMesh
            key={expr}
            ref={(el) => { faces.current[k] = el; }}
            args={[plane(s * 0.94, s * 0.94) as any, texMat(faceTexture(expr)) as any, parVisage[k]!]}
            frustumCulled={false}
          />
        ) : null,
      )}
    </group>
  );
};
