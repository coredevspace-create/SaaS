import React from 'react';
import { interpolate, useVideoConfig } from 'remotion';
import type { ShotSpec } from '@storybloc/shared';

/**
 * Le mot-clé en haut de l'image.
 *
 * C'est le deuxième texte des vidéos de référence, et il ne faut pas le
 * confondre avec les sous-titres : les sous-titres suivent la voix mot à mot,
 * le mot-clé ANNONCE. « 0 LETTRE », « 2 ANS », « LE LENDEMAIN ». Il tient tout
 * le plan, il est gros, il est en capitales, et il est rare — c'est sa rareté
 * qui lui donne son poids.
 *
 * Posé en haut du cadre, là où aucun visage ne va : les sous-titres, eux,
 * doivent s'écarter du personnage, pas lui.
 */

const COULEURS = {
  white: '#ffffff',
  yellow: '#ffd400',
  red: '#ff3b30',
} as const;

export const Headline: React.FC<{
  headline: NonNullable<ShotSpec['headline']>;
  progress: number;
}> = ({ headline, progress }) => {
  const { height } = useVideoConfig();

  // Petit ressort à l'entrée, piloté par la PROGRESSION du plan et non par une
  // horloge : deux images calculées sur deux machines différentes doivent
  // donner exactement le même résultat.
  const pop = interpolate(progress, [0, 0.06], [0.86, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: height * 0.085,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 50px',
        transform: `scale(${pop})`,
        pointerEvents: 'none',
      }}
    >
      <span
        style={{
          fontFamily: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
          // Largeur d'abord : le mot-clé ne doit jamais toucher les bords. À
          // 0,6 em par caractère, c'est la longueur qui fixe la taille, et le
          // plafond de 132 px ne joue que sur les mots courts.
          fontSize: Math.min(132, Math.round(864 / (0.6 * Math.max(4, headline.text.length)))),
          lineHeight: 1,
          fontWeight: 900,
          letterSpacing: -1,
          // Le schéma met déjà le texte en capitales ; on le refait ici pour
          // que l'aperçu, qui court-circuite la validation, montre la vérité.
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          color: COULEURS[headline.color],
          WebkitTextStroke: '9px #000000',
          paintOrder: 'stroke fill',
          textShadow: '0 6px 14px rgba(0,0,0,0.55)',
        }}
      >
        {headline.text}
      </span>
    </div>
  );
};
