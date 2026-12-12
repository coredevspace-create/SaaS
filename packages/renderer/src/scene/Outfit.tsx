import React from 'react';
import type { CharacterStyle } from '@storybloc/shared';
import { BODY } from './rig.ts';
import { mat, roundedBox, shade, sphere, type Finish } from './geo.ts';

/**
 * Les tenues et les accessoires.
 *
 * Avant, un personnage était un bloc de couleur unie posé sur deux jambes :
 * deux élèves ne se distinguaient que par leur teinte, un professeur
 * ressemblait à un enfant repeint, et aucun plan ne disait qui était qui. Les
 * vidéos de référence font l'inverse — on reconnaît le facteur à sa casquette
 * et son écusson avant même qu'il parle.
 *
 * Une tenue est un PETIT NOMBRE DE BOÎTES posées sur le torse, plus deux
 * couleurs dérivées : celle du bas de corps et celle des manches. Rien n'est
 * modélisé à part : tout se construit à partir de `outfitColor`, donc une
 * tenue reste gratuite en mémoire et se décline à l'infini en couleur.
 *
 * Les coordonnées sont relatives au TORSE : l'origine est le centre du torse.
 */

export interface Tenue {
  /**
   * Couleur du TORSE, quand la tenue ne la prend pas telle quelle dans
   * `outfitColor`. Une veste de costume est sombre : laisser le torse à la
   * couleur vive choisie donnait un blazer fuchsia avec des manches noires.
   */
  torse?: string;
  /** Couleur du bas de corps (pantalon, jupe, short). */
  bas: string;
  /** Couleur des bras. Une peau nue pour les manches courtes. */
  manches: string;
  /**
   * Couleur des chaussures.
   *
   * Elle ne se déduit PAS du bas de corps : sous une robe ou un short, le bas
   * vaut la couleur de peau, et des chaussures qui en dérivent donnent des
   * pieds nus.
   */
  chaussures: string;
  /** Décor posé sur le torse. */
  deco: React.ReactNode;
  /** Les mollets sont-ils nus (short, robe) ? */
  jambesCourtes?: boolean;
}

export function tenue(style: CharacterStyle, finish: Finish, shadows: boolean): Tenue {
  const c = style.outfitColor;
  const W = BODY.torsoW;
  const H = BODY.torsoH;
  const D = BODY.torsoD;
  const avant = D / 2 + 0.004;

  const M = (color: string) => mat(color, finish);
  /** Une plaque posée à plat sur le devant du torse. */
  const plaque = (
    key: string,
    w: number,
    h: number,
    y: number,
    color: string,
    z = avant,
    x = 0,
    r = 0.012,
  ) => (
    <mesh key={key} position={[x, y, z]} castShadow={shadows} geometry={roundedBox(w, h, 0.012, r)} material={M(color)} />
  );
  /**
   * Un col : un bandeau qui fait le TOUR de la base du cou.
   *
   * Posé à plat sur le devant du torse, comme les autres décors, il se lisait
   * comme un badge cousu sur la poitrine — visible sur la planche de l'étape
   * 2.1. Un volume qui entoure le cou se lit de face comme de trois quarts.
   */
  const col = (key: string, color: string) => {
    const h = H * 0.1;
    return (
      <mesh
        key={key}
        position={[0, H * 0.5 - h * 0.4, 0]}
        castShadow={shadows}
        geometry={roundedBox(W * 0.44, h, D * 0.82, 0.035)}
        material={M(color)}
      />
    );
  };

  switch (style.outfit) {
    case 'suit': {
      // Costume-cravate : veste sombre, chemise claire en V, cravate.
      const veste = shade(c, -0.52);
      return {
        torse: veste,
        bas: shade(veste, -0.12),
        manches: veste,
        chaussures: '#241f1d',
        deco: (
          <>
            {plaque('chemise', W * 0.34, H * 0.78, H * 0.04, '#f5f2ea')}
            {plaque('cravate', W * 0.1, H * 0.56, -H * 0.04, shade(c, 0.34), avant + 0.008)}
            {plaque('noeud', W * 0.13, H * 0.1, H * 0.27, shade(c, 0.34), avant + 0.008)}
            {plaque('revL', W * 0.2, H * 0.74, H * 0.03, veste, avant + 0.004, -W * 0.26, 0.02)}
            {plaque('revR', W * 0.2, H * 0.74, H * 0.03, veste, avant + 0.004, W * 0.26, 0.02)}
          </>
        ),
      };
    }

    case 'uniform': {
      // Uniforme : empiècement clair aux épaules, deux boutons, écusson.
      const empiecement = shade(c, 0.22);
      return {
        bas: shade(c, -0.3),
        manches: c,
        chaussures: '#2a2520',
        deco: (
          <>
            {plaque('yoke', W * 0.96, H * 0.22, H * 0.3, empiecement)}
            {plaque('b1', W * 0.07, W * 0.07, H * 0.02, '#f0d58a', avant + 0.006, 0, 0.03)}
            {plaque('b2', W * 0.07, W * 0.07, -H * 0.2, '#f0d58a', avant + 0.006, 0, 0.03)}
            {plaque('ecusson', W * 0.17, H * 0.2, H * 0.08, '#f0d58a', avant + 0.006, -W * 0.3, 0.02)}
          </>
        ),
      };
    }

    case 'dress': {
      // Robe : le torse se prolonge en une jupe évasée qui descend sous les
      // hanches. Les jambes sont nues sous la jupe, donc raccourcies.
      const jupe = shade(c, -0.08);
      return {
        bas: style.skin,
        manches: style.skin,
        chaussures: shade(c, -0.55),
        jambesCourtes: true,
        deco: (
          <>
            {col('col', shade(c, 0.26))}
            {/* Jupe en trois paliers de plus en plus larges : un seul bloc,
                même large, se lisait comme un prolongement du torse. C'est
                l'ÉVASEMENT qui fait la robe. */}
            <mesh
              position={[0, -H * 0.32, 0]}
              castShadow={shadows}
              geometry={roundedBox(W * 1.04, H * 0.22, D * 1.06, 0.04)}
              material={M(jupe)}
            />
            <mesh
              position={[0, -H * 0.52, 0]}
              castShadow={shadows}
              geometry={roundedBox(W * 1.22, H * 0.22, D * 1.24, 0.05)}
              material={M(jupe)}
            />
            <mesh
              position={[0, -H * 0.72, 0]}
              castShadow={shadows}
              geometry={roundedBox(W * 1.42, H * 0.22, D * 1.42, 0.06)}
              material={M(shade(jupe, -0.06))}
            />
          </>
        ),
      };
    }

    case 'apron': {
      // Tablier : une plaque claire du haut de la poitrine aux cuisses, deux
      // bretelles, une poche.
      const toile = '#efe3cd';
      return {
        bas: shade(c, -0.34),
        manches: c,
        chaussures: '#4a3a2c',
        deco: (
          <>
            {plaque('tablier', W * 0.62, H * 0.86, -H * 0.06, toile, avant + 0.004)}
            {plaque('brL', W * 0.09, H * 0.3, H * 0.3, toile, avant + 0.008, -W * 0.22)}
            {plaque('brR', W * 0.09, H * 0.3, H * 0.3, toile, avant + 0.008, W * 0.22)}
            {plaque('poche', W * 0.38, H * 0.2, -H * 0.24, shade(toile, -0.12), avant + 0.01)}
          </>
        ),
      };
    }

    case 'hoodie': {
      // Sweat à capuche : capuche derrière la nuque, poche ventrale, cordons.
      const capuche = shade(c, -0.12);
      return {
        bas: shade(c, -0.42),
        manches: c,
        chaussures: '#32302f',
        deco: (
          <>
            {/* La capuche enveloppe la base du cou et déborde derrière les
                épaules : posée seulement dans le dos, la tête la masquait
                entièrement et le sweat redevenait un t-shirt. */}
            <mesh
              position={[0, H * 0.46, -D * 0.22]}
              castShadow={shadows}
              geometry={roundedBox(W * 0.78, H * 0.3, D * 1.15, 0.07)}
              material={M(capuche)}
            />
            <mesh
              position={[0, H * 0.3, -D * 0.6]}
              castShadow={shadows}
              geometry={roundedBox(W * 0.72, H * 0.62, D * 0.6, 0.07)}
              material={M(shade(capuche, -0.1))}
            />
            {plaque('poche', W * 0.6, H * 0.3, -H * 0.26, shade(c, -0.14), avant + 0.004, 0, 0.02)}
            {plaque('cordL', W * 0.035, H * 0.26, H * 0.18, '#f2ead9', avant + 0.008, -W * 0.1)}
            {plaque('cordR', W * 0.035, H * 0.26, H * 0.18, '#f2ead9', avant + 0.008, W * 0.1)}
          </>
        ),
      };
    }

    case 'sport': {
      // Tenue de sport : maillot à bande latérale, short, bras nus.
      const bande = shade(c, 0.4);
      return {
        bas: shade(c, -0.5),
        manches: style.skin,
        chaussures: '#f2f1ee',
        jambesCourtes: true,
        deco: (
          <>
            {plaque('bandeL', W * 0.1, H * 0.92, 0, bande, avant, -W * 0.3)}
            {plaque('bandeR', W * 0.1, H * 0.92, 0, bande, avant, W * 0.3)}
            {plaque('numero', W * 0.26, H * 0.3, H * 0.02, bande, avant + 0.006, 0, 0.03)}
            {col('colS', bande)}
          </>
        ),
      };
    }

    default:
      // T-shirt : manches courtes, donc avant-bras nus, et une encolure.
      return {
        bas: shade(c, -0.38),
        manches: style.skin,
        chaussures: '#32302f',
        deco: <>{col('col', shade(c, -0.2))}</>,
      };
  }
}

/**
 * Les accessoires portés sur la tête ou à l'épaule.
 *
 * Les lunettes, elles, ne sont PAS ici : elles sont dessinées sur la texture
 * du visage, parce qu'une monture modélisée devant les yeux se lit comme un
 * bandeau de censure dès qu'on recule — essayé, et abandonné.
 */
export const Accessoire: React.FC<{
  style: CharacterStyle;
  finish: Finish;
  shadows: boolean;
}> = ({ style, finish, shadows }) => {
  const s = BODY.headSize;
  const sombre = shade(style.outfitColor, -0.3);

  switch (style.accessory) {
    case 'cap':
      // Casquette : calotte posée sur la tête plus une visière qui dépasse
      // devant. La visière est ce qui la distingue d'un bonnet à distance.
      return (
        <>
          <mesh
            position={[0, s * 0.46, 0]}
            castShadow={shadows}
            geometry={roundedBox(s * 1.12, s * 0.34, s * 1.12, 0.07)}
            material={mat(style.outfitColor, finish)}
          />
          <mesh
            position={[0, s * 0.33, s * 0.72]}
            castShadow={shadows}
            geometry={roundedBox(s * 0.96, s * 0.07, s * 0.46, 0.03)}
            material={mat(sombre, finish)}
          />
          <mesh
            position={[0, s * 0.64, 0]}
            castShadow={shadows}
            geometry={sphere(s * 0.08)}
            material={mat(sombre, finish)}
          />
        </>
      );

    case 'beanie':
      // Bonnet : il descend plus bas que la casquette, couvre les oreilles,
      // et porte un revers plus clair.
      return (
        <>
          <mesh
            position={[0, s * 0.42, 0]}
            castShadow={shadows}
            geometry={roundedBox(s * 1.14, s * 0.52, s * 1.14, 0.1)}
            material={mat(style.outfitColor, finish)}
          />
          <mesh
            position={[0, s * 0.2, 0]}
            castShadow={shadows}
            geometry={roundedBox(s * 1.18, s * 0.16, s * 1.18, 0.05)}
            material={mat(shade(style.outfitColor, 0.3), finish)}
          />
          <mesh
            position={[0, s * 0.74, 0]}
            castShadow={shadows}
            geometry={sphere(s * 0.13)}
            material={mat(shade(style.outfitColor, 0.3), finish)}
          />
        </>
      );

    default:
      return null;
  }
};

/**
 * Le sac, porté en bandoulière : il appartient au TORSE et non à la tête,
 * donc il est rendu à part.
 */
export const Sac: React.FC<{ style: CharacterStyle; finish: Finish; shadows: boolean }> = ({
  style,
  finish,
  shadows,
}) => {
  if (style.accessory !== 'bag') return null;
  const W = BODY.torsoW;
  const H = BODY.torsoH;
  const D = BODY.torsoD;
  const cuir = shade(style.outfitColor, -0.55);
  return (
    <>
      {/* bandoulière, en travers de la poitrine */}
      <mesh
        position={[0, H * 0.06, D / 2 + 0.01]}
        rotation={[0, 0, 0.55]}
        castShadow={shadows}
        geometry={roundedBox(W * 0.1, H * 1.25, 0.014, 0.01)}
        material={mat(cuir, finish)}
      />
      {/* la besace elle-même, sur la hanche droite */}
      <mesh
        position={[W * 0.56, -H * 0.4, -D * 0.1]}
        castShadow={shadows}
        geometry={roundedBox(W * 0.42, H * 0.46, D * 0.6, 0.035)}
        material={mat(shade(style.outfitColor, -0.3), finish)}
      />
      <mesh
        position={[W * 0.56, -H * 0.24, D * 0.2]}
        castShadow={shadows}
        geometry={roundedBox(W * 0.44, H * 0.16, D * 0.12, 0.02)}
        material={mat(cuir, finish)}
      />
    </>
  );
};
