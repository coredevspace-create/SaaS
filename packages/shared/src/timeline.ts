import { MIN_SHOT_MS } from './catalog.ts';
import { BOARD_MAX_MS } from './tableau.ts';
import type { ShotSpec, TimelineShot, Word } from './schema.ts';

/**
 * Étape 5 du pipeline : calcul de la timeline.
 *
 * Entrée : les plans produits par Claude (chacun porte la `line` qu'il illustre)
 * et les mots horodatés de la voix.
 * Sortie : chaque plan reçoit son début et sa fin, sans trou ni chevauchement,
 * avec la durée plancher respectée.
 *
 * Le découpage est calé sur la VOIX, jamais sur une durée théorique : c'est ce
 * qui donne le rythme « 1 plan par phrase » du format de référence.
 */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}']/gu, '');

/** Associe chaque ligne de narration à sa plage de mots dans la voix. */
function lineRanges(lines: string[], words: Word[]): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  let cursor = 0;
  for (const line of lines) {
    const tokens = line.split(/\s+/).map(norm).filter(Boolean);
    const from = cursor;
    let matched = 0;
    while (cursor < words.length && matched < tokens.length) {
      const w = norm(words[cursor]!.text);
      // Les mots de la voix portent la ponctuation d'origine ; on compare le
      // noyau alphanumérique. L'avance est monotone : pas de retour arrière,
      // donc pas de dérive cumulée.
      if (w === tokens[matched]) matched++;
      cursor++;
    }
    out.push({ from, to: Math.max(from, cursor - 1) });
  }
  // Le dernier plan va jusqu'au dernier mot, quoi qu'il arrive.
  if (out.length) out[out.length - 1]!.to = words.length - 1;
  return out;
}

export function buildTimeline(specs: ShotSpec[], words: Word[]): TimelineShot[] {
  if (specs.length === 0 || words.length === 0) return [];

  // Lignes distinctes, dans l'ordre d'apparition.
  const lines: string[] = [];
  for (const s of specs) if (lines[lines.length - 1] !== s.line) lines.push(s.line);
  const ranges = lineRanges(lines, words);

  const shots: TimelineShot[] = [];

  lines.forEach((line, li) => {
    const group = specs.filter((s) => s.line === line);
    const { from, to } = ranges[li]!;
    const startMs = words[from]!.startMs;
    // La fin d'une ligne s'étire jusqu'au début de la suivante : sinon on voit
    // un trou noir pendant les silences de respiration.
    const next = ranges[li + 1];
    const endMs = next ? words[next.from]!.startMs : words[to]!.endMs;

    const span = endMs - startMs;
    const per = span / group.length;
    group.forEach((spec, i) => {
      shots.push({
        spec,
        startMs: Math.round(startMs + per * i),
        endMs: Math.round(i === group.length - 1 ? endMs : startMs + per * (i + 1)),
      });
    });
  });

  return plafonnerTableau(enforceMinDuration(shots));
}

/**
 * Plafond des plans de tableau.
 *
 * Une ardoise ne joue pas : passé une seconde et demie, elle arrête la vidéo.
 * Le temps retiré n'est pas perdu — il va au plan voisin, sinon on ouvrirait
 * un trou noir dans la bande.
 */
function plafonnerTableau(shots: TimelineShot[]): TimelineShot[] {
  if (shots.length <= 1) return shots;
  const out = shots.map((s) => ({ ...s }));
  for (let i = 0; i < out.length; i++) {
    const s = out[i]!;
    if (s.spec.camera.target !== 'board') continue;
    if (s.endMs - s.startMs <= BOARD_MAX_MS) continue;

    const suivant = out[i + 1];
    if (suivant) {
      // Le plan du tableau garde son début et rend sa fin au plan suivant.
      s.endMs = s.startMs + BOARD_MAX_MS;
      suivant.startMs = s.endMs;
    } else {
      // Dernier plan : c'est le précédent qui récupère le temps.
      s.startMs = s.endMs - BOARD_MAX_MS;
      out[i - 1]!.endMs = s.startMs;
    }
  }
  return out;
}

/**
 * Durée plancher : un plan de moins de 0,8 s ne se lit pas. On fusionne avec le
 * suivant plutôt que d'étirer, pour ne pas désynchroniser le reste.
 */
function enforceMinDuration(shots: TimelineShot[]): TimelineShot[] {
  if (shots.length <= 1) return shots;
  const out: TimelineShot[] = [];
  for (const s of shots) {
    const prev = out[out.length - 1];
    if (prev && s.endMs - s.startMs < MIN_SHOT_MS) {
      prev.endMs = s.endMs; // absorbé par le plan précédent
      continue;
    }
    out.push({ ...s });
  }
  // Si le premier plan est trop court, c'est lui qui absorbe le second.
  if (out.length > 1 && out[0]!.endMs - out[0]!.startMs < MIN_SHOT_MS) {
    out[0]!.endMs = out[1]!.endMs;
    out.splice(1, 1);
  }
  return out;
}
