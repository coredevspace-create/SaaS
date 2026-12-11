import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mulberry32, seedFromString } from '@storybloc/shared';
import type { MaterialKind } from './Character.tsx';
import { boardDust, boardTexture } from './board.ts';
import { mat, mergedBoxes, plane, roundedBox, shade, texMat, type Finish } from './geo.ts';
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
  // Les références filment des salles CLAIRES. Le beige sombre d'origine
  // tirait au kaki sous une lumière rasante et ternissait tout le cadre ;
  // un mur plus clair renvoie de la lumière sur les visages, ce qui remplace
  // à moindre coût un éclairage d'appoint.
  const WALL = '#f6ecd9';
  const WALL_D = shade(WALL, -0.05);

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
      {/* Traces d'éponge et restes de leçon : toujours là, quel que soit le
          plan. Voir paintDust() dans board.ts. */}
      <mesh position={[0, 1.98, 2.43]} rotation-y={Math.PI} geometry={plane(4.9, 2.08)} material={texMat(boardDust(), true)} />

      {/* Le dessin à la craie. `boardTexture` rend `null` quand la description
          sort de son vocabulaire : on n'affiche alors rien, et l'ardoise reste
          propre. Voir l'en-tête de board.ts. */}
      {boardIllustration && boardTexture(boardIllustration) && (
        <mesh
          position={[0, 1.98, 2.42]}
          rotation-y={Math.PI}
          geometry={plane(4.4, 1.83)}
          material={texMat(boardTexture(boardIllustration)!, true)}
        />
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
      <ambientLight intensity={kind === 'basic' ? 1 : 0.52} color="#dfe6f4" />
      <directionalLight
        position={[-7, 6.5, 2]}
        intensity={1.5}
        color="#ffeccb"
        castShadow={shadows}
        shadow-mapSize-width={shadows ? 1024 : 0}
        shadow-mapSize-height={shadows ? 1024 : 0}
        shadow-camera-left={-9} shadow-camera-right={9}
        shadow-camera-top={9} shadow-camera-bottom={-9}
        shadow-camera-far={28}
        shadow-bias={-0.0012}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[6, 4.5, -2]} intensity={0.6} color="#bed6f2" />
      <directionalLight position={[0, 3, -8]} intensity={0.3} color="#ffffff" />
      {/* Face caméra, très doux : sans lui, un personnage qui regarde
          l'objectif a le visage dans son propre ombre portée, et c'est
          exactement là que se joue la lisibilité en 9:16. */}
      <directionalLight position={[0.5, 2.6, 7]} intensity={0.42} color="#fff6e8" />
    </group>
  );
};

/**
 * 18 pupitres et leurs chaises.
 *
 * La version précédente dessinait un plateau blanc posé sur un gros caisson
 * coloré : à l'image, un bloc, pas un pupitre. Les comptes de référence
 * montrent toujours un plateau fin, des pieds grêles et une chaise derrière —
 * c'est le vide entre les pieds qui donne la profondeur à un plan large.
 *
 * Chaque meuble est une géométrie FUSIONNÉE (cf. `mergedBoxes`), donc un
 * pupitre à quatre pieds coûte exactement autant à instancier qu'une boîte.
 */
const DESK_GEO = () =>
  mergedBoxes('desk', [
    { w: 0.82, h: 0.05, d: 0.56, at: [0, 0.3, 0], r: 0.018 },          // plateau
    { w: 0.78, h: 0.04, d: 0.5, at: [0, 0.24, -0.02], r: 0.015 },      // casier
    { w: 0.05, h: 0.6, d: 0.05, at: [-0.36, 0, 0.23], r: 0.02 },
    { w: 0.05, h: 0.6, d: 0.05, at: [0.36, 0, 0.23], r: 0.02 },
    { w: 0.05, h: 0.6, d: 0.05, at: [-0.36, 0, -0.23], r: 0.02 },
    { w: 0.05, h: 0.6, d: 0.05, at: [0.36, 0, -0.23], r: 0.02 },
  ]);

const CHAIR_GEO = () =>
  mergedBoxes('chair', [
    { w: 0.44, h: 0.06, d: 0.42, at: [0, 0.1, 0], r: 0.025 },          // assise
    { w: 0.44, h: 0.42, d: 0.07, at: [0, 0.33, -0.19], r: 0.03 },      // dossier
    { w: 0.04, h: 0.42, d: 0.04, at: [-0.19, -0.14, 0.17], r: 0.015 },
    { w: 0.04, h: 0.42, d: 0.04, at: [0.19, -0.14, 0.17], r: 0.015 },
    { w: 0.04, h: 0.42, d: 0.04, at: [-0.19, -0.14, -0.17], r: 0.015 },
    { w: 0.04, h: 0.42, d: 0.04, at: [0.19, -0.14, -0.17], r: 0.015 },
  ]);

const Desks: React.FC<{ kind: MaterialKind; shadows: boolean }> = ({ kind, shadows }) => {
  const tops = useRef<THREE.InstancedMesh>(null);
  const legs = useRef<THREE.InstancedMesh>(null);
  const COLORS = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f'];

  const slots = useMemo(() => {
    const rnd = mulberry32(seedFromString('desks_classroom_day'));
    const out: { x: number; z: number; color: string; chair: string; rot: number }[] = [];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 6; col++)
        out.push({
          x: (col - 2.5) * 1.0,
          z: -1.6 - row * 1.25,
          // Plateau clair, chaise colorée : c'est la chaise qui porte la
          // couleur dans les références, pas le bureau.
          color: '#f2e8d8',
          chair: COLORS[Math.floor(rnd() * COLORS.length)]!,
          rot: (rnd() - 0.5) * 0.06,
        });
    return out;
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    const one = new THREE.Vector3(1, 1, 1);
    slots.forEach((s, i) => {
      q.setFromEuler(new THREE.Euler(0, s.rot, 0));
      // Le pupitre est DEVANT l'élève (+z vers le tableau), la chaise dessous.
      m.compose(new THREE.Vector3(s.x, 0.32, s.z + 0.58), q, one);
      tops.current?.setMatrixAt(i, m);
      tops.current?.setColorAt(i, c.set(s.color));
      m.compose(new THREE.Vector3(s.x, 0.32, s.z + 0.04), q, one);
      legs.current?.setMatrixAt(i, m);
      legs.current?.setColorAt(i, c.set(s.chair));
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
      <instancedMesh ref={tops} args={[DESK_GEO() as any, mat('#ffffff', f) as any, slots.length]} castShadow={shadows} receiveShadow={shadows} frustumCulled={false} />
      <instancedMesh ref={legs} args={[CHAIR_GEO() as any, mat('#ffffff', f) as any, slots.length]} castShadow={shadows} frustumCulled={false} />
    </group>
  );
};
