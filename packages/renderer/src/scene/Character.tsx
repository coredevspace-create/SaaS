import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { mulberry32, seedFromString, type CharacterStyle, type Expression, type Pose } from '@storybloc/shared';
import { BODY, POSE_RIG, type Joint } from './rig.ts';
import { faceTexture } from './face.ts';
import { mat, plane, roundedBox, shade, sphere, texMat, type Finish } from './geo.ts';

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
  // Le segment bas remonte de 12 % dans le haut. Bout à bout, les deux
  // biseaux se touchaient par une arête et le membre semblait coupé en deux ;
  // en les faisant se chevaucher, l'articulation devient un pli.
  <group position={at} rotation={rot(upper)}>
    <mesh position={[0, -h / 2, 0]} castShadow={shadows} geometry={roundedBox(w, h, d, 0.045)} material={mat(color, finish)} />
    <group position={[0, -h * 0.88, 0]} rotation={rot(lower)}>
      <mesh position={[0, -h / 2, 0]} castShadow={shadows} geometry={roundedBox(w * 0.94, h, d * 0.94, 0.045)} material={mat(color, finish)} />
    </group>
  </group>
);

/**
 * Les cheveux.
 *
 * Trois essais ont été nécessaires et les deux premiers sont instructifs.
 *
 * 1. Une dalle plate posée sur le crâne : de profil une planche, de dos rien.
 * 2. Une demi-sphère : elle laisse les quatre COINS du cube à nu, parce qu'un
 *    cube a une diagonale de 0,71 côté là où la sphère n'a que son rayon. À
 *    l'image, une tonsure de moine.
 *
 * D'où la forme retenue : une CALOTTE en boîte, qui a la même silhouette
 * carrée que la tête et la coiffe donc intégralement, très biseautée pour
 * qu'elle paraisse moulée, et qui descend assez bas devant pour faire frange.
 * Le volume propre à la coupe se pose par-dessus.
 */
const Hair: React.FC<{ style: CharacterStyle; finish: Finish; shadows: boolean }> = ({ style, finish, shadows }) => {
  const s = BODY.headSize;
  const m = mat(style.hairColor, finish);
  const B = (w: number, h: number, d: number, p: [number, number, number], r = 0.06) => (
    <mesh position={p} castShadow={shadows} geometry={roundedBox(w, h, d, r)} material={m} />
  );
  const S = (r: number, p: [number, number, number], scaleY = 1) => (
    <mesh position={p} scale={[1, scaleY, 1]} castShadow={shadows} geometry={sphere(r)} material={m} />
  );

  /**
   * Calotte. `bas` est la hauteur, en têtes, où s'arrête le bord avant : au
   * delà de 0,16 elle mange les yeux, qui sont à 0,09.
   */
  // `bas` ne descend pas sous 0,24 : les sourcils sont dessinés à 0,26 tête
  // au-dessus du centre du visage, et une frange plus longue les recouvre —
  // on voyait alors une estafilade sombre sur les cheveux au lieu d'un
  // sourcil sur un front.
  const cap = (bas: number, over = 1.06, r = 0.09) => {
    const haut = 0.54;
    return B(s * over, s * (haut - bas), s * over, [0, s * ((haut + bas) / 2), 0], r);
  };
  // Nuque : sans elle, de dos le personnage est chauve sous la calotte.
  const nape = (h: number, drop: number) =>
    B(s * 1.04, s * h, s * 0.22, [0, s * (0.5 - drop), -s * 0.45], 0.06);

  switch (style.hair) {
    case 'buzz':
      // Coupe ras : la calotte s'arrête haut, pas de frange, pas de volume.
      return (<>{cap(0.34, 1.015, 0.05)}{nape(0.14, 0.52)}</>);

    case 'bob':
      // Carré : la masse descend jusqu'au niveau de la bouche de chaque côté.
      return (
        <>
          {cap(0.24, 1.08)}
          {B(s * 0.22, s * 0.6, s * 1.02, [-s * 0.47, s * 0.08, -s * 0.05], 0.08)}
          {B(s * 0.22, s * 0.6, s * 1.02, [s * 0.47, s * 0.08, -s * 0.05], 0.08)}
          {B(s * 1.06, s * 0.62, s * 0.24, [0, s * 0.06, -s * 0.45], 0.08)}
        </>
      );

    case 'ponytail':
      return (
        <>
          {cap(0.26, 1.06)}
          {nape(0.26, 0.56)}
          {S(s * 0.21, [0, s * 0.34, -s * 0.58])}
          {B(s * 0.24, s * 0.68, s * 0.24, [0, s * 0.0, -s * 0.64], 0.1)}
        </>
      );

    case 'curly': {
      // Afro : une grappe de sphères POSÉE SUR une calotte. Les sphères seules
      // laissaient voir le crâne entre elles ; la calotte bouche les trous et
      // les sphères donnent les boucles. Aucune ne croise le plan du visage,
      // qui est à 0,5 tête devant le centre.
      const r = s * 0.28;
      return (
        <>
          {cap(0.26, 1.05)}
          {S(s * 0.4, [0, s * 0.5, -s * 0.04])}
          {S(r, [-s * 0.36, s * 0.42, s * 0.04])}
          {S(r, [s * 0.36, s * 0.42, s * 0.04])}
          {S(r, [0, s * 0.36, -s * 0.42])}
          {S(r * 0.9, [-s * 0.34, s * 0.16, -s * 0.34])}
          {S(r * 0.9, [s * 0.34, s * 0.16, -s * 0.34])}
          {S(r * 0.8, [0, s * 0.58, s * 0.2])}
        </>
      );
    }

    default:
      // Coupe courte : calotte avec frange, nuque, et une mèche qui casse la
      // ligne du front pour que le visage ne soit pas posé sous un casque.
      return (
        <>
          {cap(0.26)}
          {nape(0.22, 0.54)}
          {B(s * 0.42, s * 0.09, s * 0.12, [-s * 0.22, s * 0.31, s * 0.5], 0.04)}
        </>
      );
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

      <Limb at={[-0.105, BODY.hipY, 0]} upper={r.legL} lower={r.shinL} w={BODY.legW} h={BODY.legH} d={BODY.legD} color={legColor} finish={finish} shadows={shadows} />
      <Limb at={[0.105, BODY.hipY, 0]} upper={r.legR} lower={r.shinR} w={BODY.legW} h={BODY.legH} d={BODY.legD} color={legColor} finish={finish} shadows={shadows} />

      <group rotation={[(r.torso.x ?? 0) + breath, (r.torso.y ?? 0) + sway, r.torso.z ?? 0]}>
        <mesh
          position={[0, BODY.hipY + BODY.torsoH / 2, 0]}
          castShadow={shadows}
          geometry={roundedBox(BODY.torsoW, BODY.torsoH, BODY.torsoD, 0.065)}
          material={mat(style.outfitColor, finish)}
        />

        <Limb at={[-(BODY.torsoW / 2 + BODY.armW / 2 - 0.038), BODY.shoulderY, 0]} upper={r.armL} lower={r.forearmL} w={BODY.armW} h={BODY.armH} d={BODY.armD} color={style.outfitColor} finish={finish} shadows={shadows} />
        <Limb at={[BODY.torsoW / 2 + BODY.armW / 2 - 0.038, BODY.shoulderY, 0]} upper={r.armR} lower={r.forearmR} w={BODY.armW} h={BODY.armH} d={BODY.armD} color={style.outfitColor} finish={finish} shadows={shadows} />

        <group position={[0, BODY.neckY, 0]} rotation={[(r.head.x ?? 0) + headBob, r.head.y ?? 0, (r.head.z ?? 0) - sway * 0.6]}>
          <mesh position={[0, s / 2, 0]} castShadow={shadows} geometry={roundedBox(s, s, s, 0.105)} material={mat(style.skin, finish)} />
          <group position={[0, s / 2, 0]}>
            <Hair style={style} finish={finish} shadows={shadows} />
            <mesh
              position={[0, 0, s / 2 + 0.004]}
              geometry={plane(s * 0.94, s * 0.94)}
              material={texMat(faceTexture(expression, blinking, style.glasses))}
            />
          </group>
        </group>
      </group>
    </group>
  );
};

export { shade };
