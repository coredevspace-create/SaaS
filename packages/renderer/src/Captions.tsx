import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { Word } from '@storybloc/shared';

/**
 * Sous-titres karaoké : 2-3 mots centrés, blanc à contour noir, mot actif en
 * jaune (§2 du cahier des charges).
 *
 * Les timings viennent de l'API de voix, pas d'une estimation. Avec ElevenLabs
 * `/with-timestamps` on reçoit des bornes par CARACTÈRE dans le même appel que
 * l'audio : plus de re-transcription Whisper, plus de réalignement, et le
 * décalage se mesure en millisecondes au lieu d'être un pari.
 */

const GROUP = 3;

export const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const groups: Word[][] = [];
  for (let i = 0; i < words.length; i += GROUP) groups.push(words.slice(i, i + GROUP));

  const group = groups.find((g) => tMs >= g[0]!.startMs && tMs < g[g.length - 1]!.endMs);
  if (!group) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 300,
        display: 'flex',
        justifyContent: 'center',
        gap: 18,
        padding: '0 60px',
        flexWrap: 'wrap',
      }}
    >
      {group.map((w, i) => {
        const active = tMs >= w.startMs && tMs < w.endMs;
        return (
          <span
            key={i}
            style={{
              fontFamily: 'Impact, Haettenschweiler, "Arial Black", sans-serif',
              fontSize: 92,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: -1,
              textTransform: 'uppercase',
              color: active ? '#ffd400' : '#ffffff',
              // Contour épais : lisible sur n'importe quel fond, sans fond opaque
              WebkitTextStroke: '12px #000000',
              paintOrder: 'stroke fill',
              transform: active ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
