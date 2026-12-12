import React from 'react';
import type { CharacterStyle } from '@storybloc/shared';
import { BODY } from './rig.ts';
import { mat, roundedBox, shade, sphere, type Finish } from './geo.ts';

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
 *
 * Neuf coupes, et chacune a du VOLUME : c'est le deuxième écart relevé avec
 * les vidéos de référence, où la chevelure est une masse sculptée et non une
 * couche de peinture sur le crâne.
 *
 * Les coordonnées sont en TÊTES : l'origine est le centre du cube de la tête,
 * et tout est multiplié par `BODY.headSize`. Changer la taille de la tête ne
 * casse donc aucune coiffure.
 */

export const Hair: React.FC<{ style: CharacterStyle; finish: Finish; shadows: boolean }> = ({
  style,
  finish,
  shadows,
}) => {
  const s = BODY.headSize;
  const m = mat(style.hairColor, finish);
  // Une deuxième teinte, un peu plus sombre, pour que les mèches posées sur la
  // masse se détachent au lieu de fondre dedans.
  const m2 = mat(shade(style.hairColor, -0.16), finish);

  const B = (w: number, h: number, d: number, p: [number, number, number], r = 0.06, sombre = false) => (
    <mesh position={p} castShadow={shadows} geometry={roundedBox(w, h, d, r)} material={sombre ? m2 : m} />
  );
  const S = (r: number, p: [number, number, number], scale: [number, number, number] = [1, 1, 1]) => (
    <mesh position={p} scale={scale} castShadow={shadows} geometry={sphere(r)} material={m} />
  );

  /**
   * Calotte. `bas` est la hauteur, en têtes, où s'arrête le bord avant.
   *
   * Elle ne descend pas sous 0,24 : les sourcils sont dessinés à 0,26 tête
   * au-dessus du centre du visage, et une frange plus longue les recouvre —
   * on voyait alors une estafilade sombre sur les cheveux au lieu d'un
   * sourcil sur un front.
   */
  const cap = (bas: number, over = 1.06, r = 0.09) => {
    const haut = 0.56;
    return B(s * over, s * (haut - bas), s * over, [0, s * ((haut + bas) / 2), 0], r);
  };
  // Nuque : sans elle, de dos le personnage est chauve sous la calotte.
  const nape = (h: number, drop: number) =>
    B(s * 1.04, s * h, s * 0.24, [0, s * (0.5 - drop), -s * 0.45], 0.06);

  switch (style.hair) {
    case 'buzz':
      // Coupe ras : la calotte s'arrête haut, pas de frange, pas de volume.
      return (<>{cap(0.34, 1.015, 0.05)}{nape(0.14, 0.52)}</>);

    case 'bob':
      // Carré : la masse descend jusqu'au niveau de la bouche de chaque côté.
      return (
        <>
          {cap(0.24, 1.08)}
          {B(s * 0.24, s * 0.62, s * 1.04, [-s * 0.48, s * 0.06, -s * 0.04], 0.08)}
          {B(s * 0.24, s * 0.62, s * 1.04, [s * 0.48, s * 0.06, -s * 0.04], 0.08)}
          {B(s * 1.08, s * 0.66, s * 0.28, [0, s * 0.04, -s * 0.46], 0.09)}
        </>
      );

    case 'ponytail':
      return (
        <>
          {cap(0.26, 1.06)}
          {nape(0.26, 0.56)}
          {S(s * 0.22, [0, s * 0.34, -s * 0.6])}
          {B(s * 0.26, s * 0.74, s * 0.26, [0, -s * 0.02, -s * 0.66], 0.11)}
        </>
      );

    case 'curly': {
      // Afro : une grappe de sphères POSÉE SUR une calotte. Les sphères seules
      // laissaient voir le crâne entre elles ; la calotte bouche les trous et
      // les sphères donnent les boucles. Aucune ne croise le plan du visage,
      // qui est à 0,5 tête devant le centre.
      const r = s * 0.3;
      return (
        <>
          {cap(0.26, 1.05)}
          {S(s * 0.44, [0, s * 0.52, -s * 0.04])}
          {S(r, [-s * 0.38, s * 0.44, s * 0.04])}
          {S(r, [s * 0.38, s * 0.44, s * 0.04])}
          {S(r, [0, s * 0.38, -s * 0.46])}
          {S(r * 0.9, [-s * 0.36, s * 0.16, -s * 0.36])}
          {S(r * 0.9, [s * 0.36, s * 0.16, -s * 0.36])}
          {S(r * 0.8, [0, s * 0.62, s * 0.2])}
          {S(r * 0.72, [-s * 0.3, s * 0.68, -s * 0.26])}
          {S(r * 0.72, [s * 0.3, s * 0.68, -s * 0.26])}
        </>
      );
    }

    case 'bun':
      // Chignon : masse tirée en arrière, nœud haut, et deux mèches qui
      // s'échappent devant les oreilles — sans elles, le crâne paraît rasé
      // sur les côtés.
      return (
        <>
          {cap(0.28, 1.05, 0.08)}
          {nape(0.2, 0.5)}
          {S(s * 0.3, [0, s * 0.62, -s * 0.3])}
          {S(s * 0.18, [0, s * 0.78, -s * 0.22])}
          {B(s * 0.12, s * 0.42, s * 0.2, [-s * 0.5, s * 0.1, s * 0.12], 0.05, true)}
          {B(s * 0.12, s * 0.42, s * 0.2, [s * 0.5, s * 0.1, s * 0.12], 0.05, true)}
        </>
      );

    case 'long':
      // Cheveux longs : une nappe qui descend dans le dos jusqu'aux omoplates,
      // plus deux pans devant les épaules.
      return (
        <>
          {cap(0.22, 1.08)}
          {B(s * 1.1, s * 1.5, s * 0.3, [0, -s * 0.35, -s * 0.45], 0.1)}
          {B(s * 0.26, s * 1.15, s * 0.44, [-s * 0.5, -s * 0.2, -s * 0.06], 0.1)}
          {B(s * 0.26, s * 1.15, s * 0.44, [s * 0.5, -s * 0.2, -s * 0.06], 0.1)}
          {B(s * 0.5, s * 0.12, s * 0.14, [-s * 0.2, s * 0.3, s * 0.52], 0.05, true)}
        </>
      );

    case 'spiky': {
      // Épis : la calotte porte cinq pointes. Elles sont inclinées vers
      // l'arrière, sinon elles ressemblent à une couronne.
      const pic = (x: number, z: number, h: number, tilt: number) => (
        <mesh
          position={[s * x, s * (0.52 + h / 2), s * z]}
          rotation={[tilt, 0, 0]}
          castShadow={shadows}
          geometry={roundedBox(s * 0.16, s * h, s * 0.16, 0.03)}
          material={m}
        />
      );
      return (
        <>
          {cap(0.3, 1.03, 0.06)}
          {nape(0.16, 0.5)}
          {pic(-0.3, 0.1, 0.34, -0.3)}
          {pic(0, 0.16, 0.42, -0.34)}
          {pic(0.3, 0.1, 0.34, -0.3)}
          {pic(-0.16, -0.2, 0.3, -0.18)}
          {pic(0.16, -0.2, 0.3, -0.18)}
        </>
      );
    }

    case 'braids':
      // Deux nattes : une masse courte, puis deux tresses faites de trois
      // boules chacune, ce qui lit comme un tressage à distance.
      return (
        <>
          {cap(0.24, 1.07)}
          {nape(0.2, 0.52)}
          {[-1, 1].map((c) => (
            <group key={c} position={[s * 0.52 * c, 0, -s * 0.1]}>
              {S(s * 0.17, [0, s * 0.18, 0])}
              {S(s * 0.15, [0, -s * 0.12, 0])}
              {S(s * 0.13, [0, -s * 0.38, 0])}
            </group>
          ))}
        </>
      );

    default:
      // Coupe courte : calotte avec frange, nuque, et une mèche qui casse la
      // ligne du front pour que le visage ne soit pas posé sous un casque.
      return (
        <>
          {cap(0.26)}
          {nape(0.22, 0.54)}
          {B(s * 0.44, s * 0.1, s * 0.14, [-s * 0.22, s * 0.31, s * 0.5], 0.04, true)}
        </>
      );
  }
};
