import {
  CATALOG_VERSION,
  buildTimeline,
  timelineSchema,
  type CharacterStyle,
  type Script,
  type ShotSpec,
  type Timeline,
  type Word,
} from '@storybloc/shared';

/** Le texte envoyé à la voix : les lignes du script, dans l'ordre, sans rien d'autre. */
export const narrationText = (script: Script) => script.lines.map((l) => l.text.trim()).join(' ');

/**
 * Étape 5 : plans + voix → timeline validée, prête pour le moteur de rendu.
 * `timelineSchema.parse` est le dernier filet : un plan sans durée, un trou
 * entre deux plans ou un personnage absent du casting n'atteint jamais le rendu.
 */
export function assembleTimeline(
  cast: Record<string, CharacterStyle>,
  specs: ShotSpec[],
  words: Word[],
  audio: string | null,
): Timeline {
  const shots = buildTimeline(specs, words);
  // La voix finit sur une respiration : le dernier plan la couvre.
  const last = shots.at(-1);
  const tailMs = 600;
  if (last && words.length) last.endMs = Math.max(last.endMs, words.at(-1)!.endMs + tailMs);
  return timelineSchema.parse({
    catalogVersion: CATALOG_VERSION,
    fps: 30,
    width: 1080,
    height: 1920,
    cast,
    shots,
    words,
    audio,
  });
}

export const timelineDurationMs = (t: Timeline) => t.shots.at(-1)!.endMs;
