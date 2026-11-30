import type { Word } from '@storybloc/shared';

/**
 * Sous-titres .srt livrés avec le MP4 (§4). Une réplique par phrase, coupée à
 * 7 mots pour rester lisible quand on les réimporte dans un éditeur vidéo.
 */
const ts = (ms: number) => {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = Math.round(ms % 1000);
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
};

export function toSrt(words: Word[], maxWords = 7): string {
  const cues: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.!?…]$/.test(w.text)) {
      cues.push(cur);
      cur = [];
    }
  }
  if (cur.length) cues.push(cur);
  return cues
    .map((c, i) => `${i + 1}\n${ts(c[0]!.startMs)} --> ${ts(c.at(-1)!.endMs)}\n${c.map((w) => w.text).join(' ')}\n`)
    .join('\n');
}
