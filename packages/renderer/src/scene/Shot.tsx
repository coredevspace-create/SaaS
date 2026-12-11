import React from 'react';
import { SET_INFO, ancrages, type CharacterStyle, type ShotSpec, type SortieCadrage } from '@storybloc/shared';
import { Character, type MaterialKind } from './Character.tsx';
import { Classroom } from './Classroom.tsx';
import { Extras } from './Extras.tsx';
import { CameraRig } from './CameraRig.tsx';

export const Shot: React.FC<{
  spec: ShotSpec;
  cast: Record<string, CharacterStyle>;
  kind?: MaterialKind;
  shadows?: boolean;
  extrasMode?: 'instanced' | 'naive';
  /**
   * Le cadrage, calculé en amont par `cadragePlan`. Il arrive d'en haut parce
   * que les sous-titres, qui sont du HTML hors du canvas, ont besoin du même
   * résultat pour ne pas se poser sur le visage.
   */
  cadrage: SortieCadrage;
}> = ({ spec, cast, cadrage, kind = 'lambert', shadows = false, extrasMode = 'instanced' }) => {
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

  return (
    <>
      <CameraRig cadrage={cadrage} />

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
