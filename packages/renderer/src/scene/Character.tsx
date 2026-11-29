import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { mulberry32, seedFromString, type CharacterStyle, type Expression, type Pose } from '@storybloc/shared';
import { BODY, POSE_RIG, type Joint } from './rig.ts';
import { faceTexture } from './face.ts';
import { mat, plane, roundedBox, shade, texMat, type Finish } from './geo.ts';

export type MaterialKind = 'lambert' | 'basic' | 'standard';
const finishOf = (k: MaterialKind): Finish => (k === 'basic' ? 'flat' : k === 'standard' ? 'soft' : 'matte');

const rot = (j: Joint | undefined): [number, number, number] => [j?.x ?? 0, j?.y ?? 0, j?.z ?? 0];

/** Ombre de contact : un dégradé radial sombre posé au sol sous le personnage.
 *  Coût quasi nul, et c'est ce qui empêche la silhouette de flotter. */
const contactShadow = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d')!;
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    tex = new THREE.CanvasTexture(cv);
    return tex;
  };
})();

const Limb: React.FC<{
  at: [number, number, number];
  upper: Joint; lower?: Joint;
  w: number; h: number; d: number;
  color: string; finish: Finish; shadows: boolean;
}> = ({ at, upper, lower, w, h, d, color, finish, shadows }) => (
  <group position={at} rotation={rot(upper)}>
    <mesh position={[0, -h / 2, 0]} castShadow={shadows} geometry={roundedBox(w, h, d, 0.03)} material={mat(color, finish)} />
    <group position={[0, -h, 0]} rotation={rot(lower)}>
      <mesh position={[0, -h / 2, 0]} castShadow={shadows} geometry={roundedBox(w * 0.9, h, d * 0.9, 0.03)} material={mat(color, finish)} />
    </group>
  </group>
);

const Hair: React.FC<{ style: CharacterStyle; finish: Finish; shadows: boolean }> = ({ style, finish, shadows }) => {
  const s = BODY.headSize;
  const m = mat(style.hairColor, finish);
  const B = (w: number, h: number, d: number, p: [number, number, number]) => (
    <mesh position={p} castShadow={shadows} geometry={roundedBox(w, h, d, 0.025)} material={m} />
  );
  switch (style.hair) {
    case 'buzz':
      return B(s * 1.01, s * 0.17, s * 1.01, [0, s * 0.43, 0]);
    case 'bob':
      return (<>{B(s * 1.09, s * 0.36, s * 1.09, [0, s * 0.37, 0])}{B(s * 1.11, s * 0.58, s * 1.0, [0, s * 0.04, -s * 0.07])}</>);
    case 'ponytail':
      return (<>{B(s * 1.07, s * 0.3, s * 1.07, [0, s * 0.39, 0])}{B(s * 0.28, s * 0.7, s * 0.28, [0, s * 0.2, -s * 0.64])}</>);
    case 'curly':
      return (<>{B(s * 1.14, s * 0.32, s * 1.14, [0, s * 0.45, 0])}{B(s * 1.26, s * 0.25, s * 1.0, [0, s * 0.3, 0])}</>);
    default:
      return (<>{B(s * 1.05, s * 0.25, s * 1.05, [0, s * 0.41, 0])}{B(s * 1.05, s * 0.29, s * 0.17, [0, s * 0.17, -s * 0.45])}</>);
  }
};

export const Character: React.FC<{
  style: CharacterStyle;
  pose: Pose;
  expression: Expression;
  position: [number, number, number];
  facing?: number;
  kind?: MaterialKind;
  shadows?: boolean;
}> = ({ style, pose, expression, position, facing = 0, kind = 'lambert', shadows = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const r = POSE_RIG[pose];
  const s = BODY.headSize;
  const finish = finishOf(kind);
  const legColor = shade(style.outfitColor, -0.38);

  // Phase propre à chaque personnage : sans ça, toute la classe respire et
  // cligne en même temps, ce qui est pire que l'immobilité.
  const rnd = mulberry32(seedFromString(style.name));
  const phase = rnd() * Math.PI * 2;
  const blinkPeriod = 2.9 + rnd() * 1.6;

  // Déterministe : fonction du seul numéro d'image, donc identique sur toutes
  // les Lambdas qui se partagent le rendu.
  const blinking = (t + phase) % blinkPeriod < 0.13;
  const breath = Math.sin(t * 1.6 + phase) * 0.012;
  const sway = Math.sin(t * 0.9 + phase) * 0.018;
  const headBob = Math.sin(t * 1.3 + phase * 1.7) * 0.022;

  return (
    <group position={[position[0], position[1] + r.rootY, position[2]]} rotation-y={facing}>
      {/* ombre de contact, posée au sol même si rootY est négatif (assis) */}
      <mesh
        position={[0, -r.rootY + 0.012, 0]}
        rotation-x={-Math.PI / 2}
        geometry={plane(1.05, 1.05)}
        material={texMat(contactShadow())}
        renderOrder={-1}
      />

      <Limb at={[-0.1, BODY.hipY, 0]} upper={r.legL} lower={r.shinL} w={BODY.legW} h={BODY.legH} d={BODY.legD} color={legColor} finish={finish} shadows={shadows} />
      <Limb at={[0.1, BODY.hipY, 0]} upper={r.legR} lower={r.shinR} w={BODY.legW} h={BODY.legH} d={BODY.legD} color={legColor} finish={finish} shadows={shadows} />

      <group rotation={[(r.torso.x ?? 0) + breath, (r.torso.y ?? 0) + sway, r.torso.z ?? 0]}>
        <mesh
          position={[0, BODY.hipY + BODY.torsoH / 2, 0]}
          castShadow={shadows}
          geometry={roundedBox(BODY.torsoW, BODY.torsoH, BODY.torsoD, 0.045)}
          material={mat(style.outfitColor, finish)}
        />

        <Limb at={[-(BODY.torsoW / 2 + BODY.armW / 2 - 0.012), BODY.shoulderY, 0]} upper={r.armL} lower={r.forearmL} w={BODY.armW} h={BODY.armH} d={BODY.armD} color={style.outfitColor} finish={finish} shadows={shadows} />
        <Limb at={[BODY.torsoW / 2 + BODY.armW / 2 - 0.012, BODY.shoulderY, 0]} upper={r.armR} lower={r.forearmR} w={BODY.armW} h={BODY.armH} d={BODY.armD} color={style.outfitColor} finish={finish} shadows={shadows} />

        <group position={[0, BODY.neckY, 0]} rotation={[(r.head.x ?? 0) + headBob, r.head.y ?? 0, (r.head.z ?? 0) - sway * 0.6]}>
          <mesh position={[0, s / 2, 0]} castShadow={shadows} geometry={roundedBox(s, s, s, 0.07)} material={mat(style.skin, finish)} />
          <group position={[0, s / 2, 0]}>
            <Hair style={style} finish={finish} shadows={shadows} />
            <mesh
              position={[0, 0, s / 2 + 0.004]}
              geometry={plane(s * 0.94, s * 0.94)}
              material={texMat(faceTexture(expression, blinking))}
            />
            {style.glasses && (
              <mesh position={[0, s * 0.04, s / 2 + 0.016]} geometry={roundedBox(s * 0.8, s * 0.15, 0.012, 0.005)} material={mat('#2b2b33', finish)} />
            )}
          </group>
        </group>
      </group>
    </group>
  );
};

export { shade };
