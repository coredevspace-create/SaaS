import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { mulberry32, seedFromString, type CharacterStyle, type Expression, type Pose } from '@storybloc/shared';
import { BODY, POSE_RIG, type Joint } from './rig.ts';
import { faceTexture } from './face.ts';
import { Hair } from './Hair.tsx';
import { Accessoire, Sac, tenue } from './Outfit.tsx';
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
  color: string;
  /** Couleur du segment bas, quand elle diffère : avant-bras nu, mollet nu. */
  colorBas?: string;
  /** Chaussure ou main, posée au bout du segment bas. */
  bout?: { w: number; h: number; d: number; color: string; avance: number };
  finish: Finish; shadows: boolean;
}> = ({ at, upper, lower, w, h, d, color, colorBas, bout, finish, shadows }) => (
  // Le segment bas remonte de 12 % dans le haut. Bout à bout, les deux
  // biseaux se touchaient par une arête et le membre semblait coupé en deux ;
  // en les faisant se chevaucher, l'articulation devient un pli.
  <group position={at} rotation={rot(upper)}>
    <mesh position={[0, -h / 2, 0]} castShadow={shadows} geometry={roundedBox(w, h, d, 0.045)} material={mat(color, finish)} />
    <group position={[0, -h * 0.88, 0]} rotation={rot(lower)}>
      <mesh position={[0, -h / 2, 0]} castShadow={shadows} geometry={roundedBox(w * 0.94, h, d * 0.94, 0.045)} material={mat(colorBas ?? color, finish)} />
      {bout && (
        <mesh
          position={[0, -h - bout.h / 2 + 0.012, bout.avance]}
          castShadow={shadows}
          geometry={roundedBox(bout.w, bout.h, bout.d, 0.028)}
          material={mat(bout.color, finish)}
        />
      )}
    </group>
  </group>
);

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
  const look = tenue(style, finish, shadows);

  // Sous une robe ou un short, c'est la COULEUR du bas de jambe qui change,
  // jamais sa longueur : raccourcir la jambe soulevait le pied et le
  // personnage flottait au-dessus du parquet. Un vêtement ne rend personne
  // plus petit.
  const chaussure = {
    w: BODY.footW,
    h: BODY.footH,
    d: BODY.footL,
    color: look.chaussures,
    avance: BODY.footL * 0.22,
  };
  const main = {
    w: BODY.armW * 0.96,
    h: BODY.armW * 0.78,
    d: BODY.armD * 0.94,
    color: style.skin,
    avance: 0,
  };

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

      {([-1, 1] as const).map((c) => (
        <Limb
          key={`leg${c}`}
          at={[c * BODY.legW * 0.56, BODY.hipY, 0]}
          upper={c < 0 ? r.legL : r.legR}
          lower={c < 0 ? r.shinL : r.shinR}
          w={BODY.legW} h={BODY.legH} d={BODY.legD}
          color={look.bas}
          colorBas={look.jambesCourtes ? style.skin : look.bas}
          bout={chaussure}
          finish={finish} shadows={shadows}
        />
      ))}

      <group rotation={[(r.torso.x ?? 0) + breath, (r.torso.y ?? 0) + sway, r.torso.z ?? 0]}>
        <group position={[0, BODY.hipY + BODY.torsoH / 2, 0]}>
          <mesh
            castShadow={shadows}
            geometry={roundedBox(BODY.torsoW, BODY.torsoH, BODY.torsoD, 0.065)}
            material={mat(look.torse ?? style.outfitColor, finish)}
          />
          {look.deco}
          <Sac style={style} finish={finish} shadows={shadows} />
          {/* Cou. Sans lui la tête est posée à plat sur les épaules, ce qui
              interdit tout mouvement de tête lisible : elle semble glisser
              plutôt que pivoter. */}
          <mesh
            position={[0, BODY.torsoH / 2 + 0.02, 0]}
            castShadow={shadows}
            geometry={roundedBox(BODY.headSize * 0.46, 0.1, BODY.headSize * 0.46, 0.02)}
            material={mat(style.skin, finish)}
          />
        </group>

        {([-1, 1] as const).map((c) => (
          <Limb
            key={`arm${c}`}
            at={[c * (BODY.torsoW / 2 + BODY.armW / 2 - 0.042), BODY.shoulderY, 0]}
            upper={c < 0 ? r.armL : r.armR}
            lower={c < 0 ? r.forearmL : r.forearmR}
            w={BODY.armW} h={BODY.armH} d={BODY.armD}
            color={style.outfitColor}
            // Manche courte : l'avant-bras prend la couleur de peau. C'est ce
            // qui distingue un t-shirt d'une veste à dix mètres.
            colorBas={look.manches}
            bout={main}
            finish={finish} shadows={shadows}
          />
        ))}

        <group position={[0, BODY.neckY, 0]} rotation={[(r.head.x ?? 0) + headBob, r.head.y ?? 0, (r.head.z ?? 0) - sway * 0.6]}>
          <mesh position={[0, s / 2, 0]} castShadow={shadows} geometry={roundedBox(s, s, s, 0.09)} material={mat(style.skin, finish)} />
          <group position={[0, s / 2, 0]}>
            {/* Un couvre-chef remplace la coiffure sur le dessus du crâne ;
                la laisser dessous donnait des mèches qui traversent la
                casquette. */}
            {style.accessory === 'cap' || style.accessory === 'beanie' ? null : (
              <Hair style={style} finish={finish} shadows={shadows} />
            )}
            <Accessoire style={style} finish={finish} shadows={shadows} />
            <mesh
              position={[0, 0, s / 2 + 0.004]}
              geometry={plane(s * 0.94, s * 0.94)}
              material={texMat(
                faceTexture(expression, blinking, {
                  glasses: style.glasses,
                  sunglasses: style.accessory === 'sunglasses',
                  lashes: style.lashes,
                  lipstick: style.lipstick,
                }),
              )}
            />
          </group>
        </group>
      </group>
    </group>
  );
};

export { shade };
