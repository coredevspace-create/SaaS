import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { ShotSpec } from '@storybloc/shared';

/**
 * Texte flottant façon interface de jeu.
 *
 * Relevé sur les 5 vidéos de référence : gros « −10 € » rouges qui montent et
 * s'effacent, « Z z z » qui dérivent, cartouches blancs pour les repères
 * temporels. C'est aussi identifiable que les sous-titres, et c'est du HTML
 * par-dessus le canvas : coût de rendu nul.
 *
 * L'animation est fonction de la progression DU PLAN, pas d'une horloge :
 * même contrainte que la caméra, pour que le rendu distribué raccorde.
 */
export const Fx: React.FC<{ fx: NonNullable<ShotSpec['fx']>; progress: number }> = ({ fx, progress }) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();

  const rise = interpolate(progress, [0, 1], [0, -130], { extrapolateRight: 'clamp' });
  const fade = interpolate(progress, [0, 0.12, 0.72, 1], [0, 1, 1, 0], { extrapolateRight: 'clamp' });
  const pop = interpolate(progress, [0, 0.14], [0.6, 1], { extrapolateRight: 'clamp' });

  const left = width * fx.x;
  const top = height * fx.y;

  if (fx.kind === 'sleep') {
    // Trois Z décalés dans le temps et l'espace : l'effet classique du sommeil.
    return (
      <>
        {[0, 1, 2].map((i) => {
          const p = (progress * 1.6 + i * 0.33) % 1;
          return (
            <span
              key={i}
              style={{
                position: 'absolute',
                left: left + i * 34,
                top: top - p * 150,
                fontFamily: '"Trebuchet MS", sans-serif',
                fontSize: 40 + i * 14,
                fontWeight: 900,
                color: '#ffffff',
                WebkitTextStroke: '4px #000000',
                paintOrder: 'stroke fill',
                opacity: interpolate(p, [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
                transform: `rotate(${-8 + i * 7}deg)`,
              }}
            >
              Z
            </span>
          );
        })}
      </>
    );
  }

  if (fx.kind === 'shout') {
    // Cartouche blanc arrondi : les repères temporels (« IL Y A 3 ANS »).
    return (
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top,
          display: 'flex',
          justifyContent: 'center',
          opacity: fade,
          transform: `scale(${pop})`,
        }}
      >
        <span
          style={{
            background: '#ffffff',
            color: '#15131c',
            borderRadius: 999,
            padding: '14px 36px',
            fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif',
            fontSize: 52,
            fontWeight: 900,
            letterSpacing: 0.5,
            boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
            whiteSpace: 'nowrap',
          }}
        >
          {fx.text}
        </span>
      </div>
    );
  }

  // 'value' : le chiffre de dégâts rouge qui monte.
  return (
    <span
      style={{
        position: 'absolute',
        left,
        top: top + rise,
        transform: `translateX(-50%) scale(${pop})`,
        fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif',
        fontSize: 104,
        fontWeight: 900,
        color: '#ff2f2f',
        WebkitTextStroke: '9px #000000',
        paintOrder: 'stroke fill',
        textShadow: '0 6px 14px rgba(0,0,0,0.6)',
        opacity: fade,
        whiteSpace: 'nowrap',
      }}
    >
      {fx.text}
    </span>
  );
};
