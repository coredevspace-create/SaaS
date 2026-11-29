import React from 'react';
import type { CharacterStyle, Expression, Pose } from '@storybloc/shared';
import { BODY, POSE_RIG, type Joint } from './rig.ts';
import { faceTexture } from './face.ts';

export type MaterialKind = 'lambert' | 'basic' | 'standard';

/**
 * Le choix du matériau est un LEVIER DE COÛT, pas un détail esthétique.
 * En WebGL logiciel (Lambda sans GPU) le shader de fragment tourne sur CPU pour
 * chaque pixel de 1080x1920. `standard` (PBR) est plusieurs fois plus cher que
 * `lambert`, pour un rendu en aplats qui n'en profite pas. Mesuré dans le bench.
 */
const Mat: React.FC<{ kind: MaterialKind; color: string; map?: any; transparent?: boolean }> = ({
  kind,
  color,
  map,
  transparent,
}) => {
  if (kind === 'basic') return <meshBasicMaterial color={color} map={map} transparent={transparent} />;
  if (kind === 'standard')
    return <meshStandardMaterial color={color} map={map} transparent={transparent} roughness={0.75} metalness={0} />;
  return <meshLambertMaterial color={color} map={map} transparent={transparent} />;
};

const rot = (j: Joint | undefined): [number, number, number] => [j?.x ?? 0, j?.y ?? 0, j?.z ?? 0];

/** Membre à deux segments (bras/avant-bras, cuisse/tibia) avec pivots corrects. */
const Limb: React.FC<{
  at: [number, number, number];
  upper: Joint;
  lower?: Joint;
  w: number; h: number; d: number;
  color: string;
  kind: MaterialKind;
  shadows: boolean;
}> = ({ at, upper, lower, w, h, d, color, kind, shadows }) => (
  <group position={at} rotation={rot(upper)}>
    <mesh position={[0, -h / 2, 0]} castShadow={shadows}>
      <boxGeometry args={[w, h, d]} />
      <Mat kind={kind} color={color} />
    </mesh>
    <group position={[0, -h, 0]} rotation={rot(lower)}>
      <mesh position={[0, -h / 2, 0]} castShadow={shadows}>
        <boxGeometry args={[w * 0.92, h, d * 0.92]} />
        <Mat kind={kind} color={color} />
      </mesh>
    </group>
  </group>
);

const Hair: React.FC<{ style: CharacterStyle; kind: MaterialKind; shadows: boolean }> = ({
  style,
  kind,
  shadows,
}) => {
  const s = BODY.headSize;
  const c = style.hairColor;
  switch (style.hair) {
    case 'buzz':
      return (
        <mesh position={[0, s * 0.42, 0]} castShadow={shadows}>
          <boxGeometry args={[s * 1.01, s * 0.18, s * 1.01]} />
          <Mat kind={kind} color={c} />
        </mesh>
      );
    case 'bob':
      return (
        <>
          <mesh position={[0, s * 0.36, 0]} castShadow={shadows}>
            <boxGeometry args={[s * 1.1, s * 0.4, s * 1.1]} />
            <Mat kind={kind} color={c} />
          </mesh>
          <mesh position={[0, s * 0.02, -s * 0.06]} castShadow={shadows}>
            <boxGeometry args={[s * 1.12, s * 0.62, s * 1.02]} />
            <Mat kind={kind} color={c} />
          </mesh>
        </>
      );
    case 'ponytail':
      return (
        <>
          <mesh position={[0, s * 0.38, 0]} castShadow={shadows}>
            <boxGeometry args={[s * 1.08, s * 0.32, s * 1.08]} />
            <Mat kind={kind} color={c} />
          </mesh>
          <mesh position={[0, s * 0.18, -s * 0.66]} castShadow={shadows}>
            <boxGeometry args={[s * 0.3, s * 0.72, s * 0.3]} />
            <Mat kind={kind} color={c} />
          </mesh>
        </>
      );
    case 'curly':
      return (
        <>
          <mesh position={[0, s * 0.46, 0]} castShadow={shadows}>
            <boxGeometry args={[s * 1.16, s * 0.34, s * 1.16]} />
            <Mat kind={kind} color={c} />
          </mesh>
          <mesh position={[0, s * 0.3, 0]} castShadow={shadows}>
            <boxGeometry args={[s * 1.28, s * 0.26, s * 1.02]} />
            <Mat kind={kind} color={c} />
          </mesh>
        </>
      );
    default: // short
      return (
        <>
          <mesh position={[0, s * 0.4, 0]} castShadow={shadows}>
            <boxGeometry args={[s * 1.06, s * 0.26, s * 1.06]} />
            <Mat kind={kind} color={c} />
          </mesh>
          <mesh position={[0, s * 0.16, -s * 0.46]} castShadow={shadows}>
            <boxGeometry args={[s * 1.06, s * 0.3, s * 0.18]} />
            <Mat kind={kind} color={c} />
          </mesh>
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
  const r = POSE_RIG[pose];
  const s = BODY.headSize;
  const legColor = shade(style.outfitColor, -0.35);

  return (
    <group position={[position[0], position[1] + r.rootY, position[2]]} rotation-y={facing}>
      <Limb at={[-0.11, BODY.hipY, 0]} upper={r.legL} lower={r.shinL} w={BODY.legW} h={BODY.legH} d={BODY.legD} color={legColor} kind={kind} shadows={shadows} />
      <Limb at={[0.11, BODY.hipY, 0]} upper={r.legR} lower={r.shinR} w={BODY.legW} h={BODY.legH} d={BODY.legD} color={legColor} kind={kind} shadows={shadows} />

      <group rotation={rot(r.torso)}>
        <mesh position={[0, BODY.hipY + BODY.torsoH / 2, 0]} castShadow={shadows}>
          <boxGeometry args={[BODY.torsoW, BODY.torsoH, BODY.torsoD]} />
          <Mat kind={kind} color={style.outfitColor} />
        </mesh>

        <Limb at={[-(BODY.torsoW / 2 + BODY.armW / 2 - 0.01), BODY.shoulderY, 0]} upper={r.armL} lower={r.forearmL} w={BODY.armW} h={BODY.armH} d={BODY.armD} color={style.outfitColor} kind={kind} shadows={shadows} />
        <Limb at={[BODY.torsoW / 2 + BODY.armW / 2 - 0.01, BODY.shoulderY, 0]} upper={r.armR} lower={r.forearmR} w={BODY.armW} h={BODY.armH} d={BODY.armD} color={style.outfitColor} kind={kind} shadows={shadows} />

        <group position={[0, BODY.neckY, 0]} rotation={rot(r.head)}>
          <mesh position={[0, s / 2, 0]} castShadow={shadows}>
            <boxGeometry args={[s, s, s]} />
            <Mat kind={kind} color={style.skin} />
          </mesh>
          <group position={[0, s / 2, 0]}>
            <Hair style={style} kind={kind} shadows={shadows} />
            {/* Le visage : un plan texturé juste devant la face du cube. */}
            <mesh position={[0, 0, s / 2 + 0.002]}>
              <planeGeometry args={[s * 0.96, s * 0.96]} />
              <Mat kind="basic" color="#ffffff" map={faceTexture(expression)} transparent />
            </mesh>
            {style.glasses && (
              <mesh position={[0, s * 0.04, s / 2 + 0.01]}>
                <boxGeometry args={[s * 0.84, s * 0.16, 0.01]} />
                <Mat kind="basic" color="#2b2b33" />
              </mesh>
            )}
          </group>
        </group>
      </group>
    </group>
  );
};

/** Assombrit/éclaircit une couleur hex — évite d'avoir une palette à maintenir. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amount > 0 ? (255 - v) * amount : v * amount))));
  return `#${[f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
