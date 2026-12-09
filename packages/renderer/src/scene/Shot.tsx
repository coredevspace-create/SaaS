import React from 'react';
import { SET_INFO, type CharacterStyle, type ShotSpec } from '@storybloc/shared';
import { Character, type MaterialKind } from './Character.tsx';
import { Classroom } from './Classroom.tsx';
import { Extras } from './Extras.tsx';
import { CameraRig } from './CameraRig.tsx';
import { BODY, POSE_RIG } from './rig.ts';

/**
 * Emplacements nommés du décor.
 *
 * Claude choisit un `anchor` (0-5), jamais des coordonnées. Il ne peut donc pas
 * placer un personnage dans un mur, et on peut déplacer un pupitre sans
 * invalider les projets déjà générés.
 */
const ANCHORS: { pos: [number, number, number]; facing: number }[] = [
  { pos: [0, 0, 0], facing: 0 },          // 0 — héros, 1er rang centre
  { pos: [-1.05, 0, -0.1], facing: 0 },   // 1 — voisin gauche
  { pos: [1.05, 0, -0.1], facing: 0 },    // 2 — voisin droite
  { pos: [0.9, 0, 1.75], facing: Math.PI },// 3 — devant le tableau (la prof)
  { pos: [-2.1, 0, 0.5], facing: 0.2 },   // 4
  { pos: [2.1, 0, 0.5], facing: -0.2 },   // 5
];

export const Shot: React.FC<{
  spec: ShotSpec;
  cast: Record<string, CharacterStyle>;
  progress: number;
  kind?: MaterialKind;
  shadows?: boolean;
  extrasMode?: 'instanced' | 'naive';
}> = ({ spec, cast, progress, kind = 'lambert', shadows = false, extrasMode = 'instanced' }) => {
  // Un décor non dessiné doit échouer franchement.
  //
  // Sans cette garde, Shot affichait <Classroom> quel que soit `spec.set` : une
  // scène « chambre de nuit » se rendait silencieusement en salle de classe.
  // Une image fausse coûte plus cher qu'un job en erreur — elle est facturée,
  // livrée, et personne ne sait pourquoi la vidéo ne correspond pas au script.
  //
  // `SET_INFO[...].rendered` est la même source que celle qui alimente
  // RENDERED_SETS, donc le prompt de Claude et le sélecteur de l'interface :
  // les trois ne peuvent pas diverger.
  if (!SET_INFO[spec.set]?.rendered) {
    throw new Error(
      `Décor « ${spec.set} » non dessiné par le moteur (plan ${spec.shot_id}). ` +
      `Décors disponibles : ${Object.keys(SET_INFO).filter((k) => SET_INFO[k as keyof typeof SET_INFO].rendered).join(', ')}.`,
    );
  }

  const hero = spec.characters[0];
  const heroAnchor = hero ? ANCHORS[hero.anchor] ?? ANCHORS[0]! : ANCHORS[0]!;
  // Un personnage assis a la tête 42 cm plus bas qu'un debout : viser une
  // hauteur fixe décadre tous les gros plans. On la dérive donc de la pose.
  const heroHeadY = (hero ? POSE_RIG[hero.pose].rootY : 0) + BODY.neckY + BODY.headSize / 2;

  return (
    <>
      <CameraRig
        type={spec.camera.type}
        target={spec.camera.target}
        move={spec.camera.move}
        progress={progress}
        heroPos={heroAnchor.pos}
        heroHeadY={heroHeadY}
      />

      <Classroom kind={kind} shadows={shadows} boardIllustration={spec.board ? spec.board.illustration : null} />

      {spec.extras > 0 && (
        <Extras count={spec.extras} seed={spec.shot_id} mode={extrasMode} kind={kind} shadows={shadows} />
      )}

      {spec.characters.map((c) => {
        const style = cast[c.ref];
        if (!style) return null; // déjà rejeté par Zod, ceinture et bretelles
        const a = ANCHORS[c.anchor] ?? ANCHORS[0]!;
        return (
          <Character
            key={c.ref}
            style={style}
            pose={c.pose}
            expression={c.expression}
            position={a.pos}
            facing={a.facing}
            kind={kind}
            shadows={shadows}
          />
        );
      })}
    </>
  );
};
