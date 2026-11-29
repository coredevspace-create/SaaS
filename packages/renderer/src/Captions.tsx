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

const MAX_WORDS = 3;
/** Au-delà, le groupe passe sur deux lignes en 9:16 et le mot actif se perd. */
const MAX_CHARS = 18;

/**
 * Regroupement des mots.
 *
 * Un simple découpage par paquets de 3 produit des groupes qui chevauchent deux
 * phrases (« d'équitation. / Jeudi, plus ») et qui débordent sur deux lignes dès
 * qu'un mot est long. On coupe donc sur trois critères : fin de phrase, nombre
 * de mots, longueur affichée.
 */
function groupWords(words: Word[]): Word[][] {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  let chars = 0;
  for (const w of words) {
    const len = w.text.length;
    if (cur.length && (cur.length >= MAX_WORDS || chars + len > MAX_CHARS)) {
      groups.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += len + 1;
    // Fin de phrase : on ferme le groupe, quoi qu'il arrive.
    if (/[.!?…]$/.test(w.text)) {
      groups.push(cur);
      cur = [];
      chars = 0;
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
}

export const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const groups = React.useMemo(() => groupWords(words), [words]);

  // Le groupe reste affiché jusqu'au début du suivant : sinon les sous-titres
  // clignotent pendant les silences de respiration.
  const i = groups.findIndex((g, k) => {
    const next = groups[k + 1];
    return tMs >= g[0]!.startMs && (next ? tMs < next[0]!.startMs : tMs < g[g.length - 1]!.endMs + 400);
  });
  const group = i === -1 ? null : groups[i]!;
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
        flexWrap: 'nowrap',
        whiteSpace: 'nowrap',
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
