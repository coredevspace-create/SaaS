import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Word } from '@storybloc/shared';

/**
 * Sous-titres.
 *
 * Deux presets, parce que la référence et le cahier des charges ne disent pas
 * la même chose :
 *
 *  - `reference` : ce qui a été relevé sur les vidéos de @tikcast_fr — UN seul
 *    mot à la fois, blanc, sans-serif arrondi gras, contour noir FIN plus
 *    ombre portée, placé à ~57 % de hauteur. Pas de mot jaune.
 *  - `karaoke` : ce que décrit le §2 du cahier des charges — 2 à 3 mots, mot
 *    actif en jaune, gros contour. C'est un style différent, pas une version
 *    ratée : à départager sur les chiffres de rétention, pas sur l'intuition.
 */

export type CaptionStyle = 'reference' | 'karaoke';

const MAX_CHARS = 18;

function groupWords(words: Word[], style: CaptionStyle): Word[][] {
  const maxWords = style === 'reference' ? 1 : 3;
  const groups: Word[][] = [];
  let cur: Word[] = [];
  let chars = 0;
  for (const w of words) {
    if (cur.length && (cur.length >= maxWords || chars + w.text.length > MAX_CHARS)) {
      groups.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += w.text.length + 1;
    if (/[.!?…]$/.test(w.text)) {
      groups.push(cur);
      cur = [];
      chars = 0;
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
}

export const Captions: React.FC<{ words: Word[]; style?: CaptionStyle }> = ({
  words,
  style = 'reference',
}) => {
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const groups = React.useMemo(() => groupWords(words, style), [words, style]);

  const i = groups.findIndex((g, k) => {
    const next = groups[k + 1];
    return tMs >= g[0]!.startMs && (next ? tMs < next[0]!.startMs : tMs < g[g.length - 1]!.endMs + 400);
  });
  if (i === -1) return null;
  const group = groups[i]!;

  // Petit ressort à l'apparition : 90 ms, imperceptible mais ça "claque".
  const since = tMs - group[0]!.startMs;
  const pop = interpolate(since, [0, 90], [0.88, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });

  const ref = style === 'reference';

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: ref ? height * 0.555 : undefined,
        bottom: ref ? undefined : 300,
        display: 'flex',
        justifyContent: 'center',
        gap: ref ? 0 : 18,
        padding: '0 60px',
        flexWrap: 'nowrap',
        whiteSpace: 'nowrap',
        transform: `scale(${pop})`,
      }}
    >
      {group.map((w, k) => {
        const active = tMs >= w.startMs && tMs < w.endMs;
        return (
          <span
            key={k}
            style={{
              fontFamily: ref
                ? '"Trebuchet MS", "Segoe UI", Verdana, sans-serif'
                : 'Impact, Haettenschweiler, "Arial Black", sans-serif',
              fontSize: ref ? 74 : 92,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: ref ? 0 : -1,
              textTransform: ref ? 'none' : 'uppercase',
              color: !ref && active ? '#ffd400' : '#ffffff',
              // Contour FIN + ombre portée : c'est ce qui distingue le style
              // de la référence du gros contour façon Impact.
              WebkitTextStroke: ref ? '5px #000000' : '12px #000000',
              paintOrder: 'stroke fill',
              textShadow: ref ? '0 5px 10px rgba(0,0,0,0.55)' : 'none',
              transform: !ref && active ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
