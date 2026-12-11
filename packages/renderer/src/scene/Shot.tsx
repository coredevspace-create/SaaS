import React from 'react';
import { SET_INFO, ancrages, sujetDepuis, type CharacterStyle, type ShotSpec } from '@storybloc/shared';
import { Character, type MaterialKind } from './Character.tsx';
import { Classroom } from './Classroom.tsx';
import { Extras } from './Extras.tsx';
import { CameraRig } from './CameraRig.tsx';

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

  const ANCHORS = ancrages(spec.set);

  /**
   * Le personnage visé et les autres.
   *
   * Les deux comptent pour la caméra : le premier détermine le cadrage, les
   * seconds l'empêchent de se placer dans une tête ou de filmer une nuque.
   * C'est la correction du défaut le plus visible de la première vidéo.
   */
  const place = (c: ShotSpec['characters'][number]) => {
    const a = ANCHORS[c.anchor] ?? ANCHORS[0]!;
    return sujetDepuis(a.pos, c.pose, a.facing);
  };

  const hero = spec.characters[0];
  const sujet = hero ? place(hero) : null;
  // Quand la caméra ne vise PAS un personnage — un plan de salle, un plan du
  // tableau — le héros n'est plus le sujet : il devient un obstacle comme les
  // autres. L'oublier donnait des plans de salle où un crâne du premier rang
  // mangeait la moitié de l'image.
  const obstacles = (spec.camera.target === 'hero'
    ? spec.characters.slice(1)
    : spec.characters
  ).map(place);

  return (
    <>
      <CameraRig
        type={spec.camera.type}
        target={spec.camera.target}
        move={spec.camera.move}
        progress={progress}
        sujet={sujet}
        obstacles={obstacles}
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
