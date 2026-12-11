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
    /**
     * Un cri, écrit comme un cri.
     *
     * La version précédente posait un cartouche blanc à 52 px, hérité du
     * repère temporel (« IL Y A 3 ANS »). Un fond blanc discret convient à une
     * indication de temps ; pour une exclamation, il annule justement ce qu'on
     * cherche. Les comptes de référence écrivent ces mots-là en capitales
     * jaunes à gros contour noir, posées sur l'image sans support.
     *
     * Le léger pivot et le sursaut d'échelle font le reste : un texte
     * parfaitement horizontal a l'air d'un sous-titre, pas d'une réaction.
     */
    const tilt = -2.5 + (fx.text.length % 3) * 2.5;
    return (
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top,
          display: 'flex',
          justifyContent: 'center',
          padding: '0 48px',
          opacity: fade,
          transform: `scale(${pop}) rotate(${tilt}deg)`,
        }}
      >
        <span
          style={{
            fontFamily: 'Impact, Haettenschweiler, "Arial Black", sans-serif',
            fontSize: fx.text.length > 14 ? 78 : 98,
            lineHeight: 1,
            fontWeight: 900,
            letterSpacing: -1,
            textTransform: 'uppercase',
            color: '#ffd400',
            WebkitTextStroke: '16px #000000',
            paintOrder: 'stroke fill',
            textShadow: '0 8px 18px rgba(0,0,0,0.5)',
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
