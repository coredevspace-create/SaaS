import { z } from 'zod';
import {
  ACCESSORIES,
  ANNOTATIONS,
  CAMERA_MOVES,
  CAMERA_TARGETS,
  CAMERA_TYPES,
  EXPRESSIONS,
  FX_KINDS,
  HAIRSTYLES,
  MIN_SHOT_MS,
  OUTFITS,
  POSES,
  RENDERED_SETS,
  WORDS_PER_SECOND,
} from './catalog.ts';
import { HEADLINE_COLORS, characterStyleSchema, shotSpecSchema, type CharacterStyle, type ShotSpec } from './schema.ts';
import { countWords, type ProjectInput, type Script } from './script.ts';

/**
 * Étape 2 du pipeline : la mise en scène.
 *
 * Deux schémas distincts, volontairement :
 *
 * - `stagingWireSchema` est ce que Claude REMPLIT. Il est envoyé comme format de
 *   sortie structurée, donc limité à ce que JSON Schema exprime : énumérations,
 *   champs obligatoires, null explicites. Aucun champ que le serveur sait
 *   calculer seul n'y figure — ni `shot_id`, ni le texte de la ligne.
 * - `shotSpecSchema` (schema.ts) est ce que le moteur de rendu LIT. Il porte les
 *   règles croisées (ancre existante dans ce décor, tableau seulement là où il
 *   y en a un…) que JSON Schema ne sait pas dire.
 *
 * `assembleStaging` passe de l'un à l'autre et renvoie chaque écart sous forme
 * de phrase, pour la relance.
 *
 * Pourquoi un index de ligne et pas le texte : `buildTimeline` regroupe les
 * plans par égalité stricte du texte. Si Claude recopie une ligne avec une
 * virgule de moins, le plan se détache de sa voix. Avec un index, cette classe
 * d'erreur n'existe pas.
 */

export const stagingWireSchema = z.object({
  cast: z.array(
    z.object({
      ref: z.string(),
      skin: z.string().describe('couleur de peau, hex #rrggbb'),
      hair: z.enum(HAIRSTYLES),
      hairColor: z.string().describe('hex #rrggbb'),
      outfitColor: z.string().describe('couleur du haut, hex #rrggbb, vive et distincte des autres personnages'),
      glasses: z.boolean(),
      outfit: z.enum(OUTFITS),
      accessory: z.enum(ACCESSORIES),
      lashes: z.boolean(),
      lipstick: z.boolean(),
    }),
  ),
  shots: z.array(
    z.object({
      line: z.number().int().describe('index de la ligne du script illustrée par ce plan'),
      set: z.enum(RENDERED_SETS as unknown as [string, ...string[]]),
      camera: z.object({
        type: z.enum(CAMERA_TYPES),
        target: z.enum(CAMERA_TARGETS),
        move: z.enum(CAMERA_MOVES),
      }),
      characters: z.array(
        z.object({
          ref: z.string(),
          pose: z.enum(POSES),
          expression: z.enum(EXPRESSIONS),
          anchor: z.number().int(),
        }),
      ),
      extras: z.number().int().describe('nombre de figurants en arrière-plan, 0 à 30'),
      board: z
        .object({ illustration: z.string(), mode: z.literal('svg') })
        .nullable()
        .describe("contenu de l'écran-rêve, ou null"),
      annotations: z.array(z.enum(ANNOTATIONS)),
      headline: z
        .object({
          text: z.string().describe('1 à 3 mots en capitales, 22 caractères au plus'),
          color: z.enum(HEADLINE_COLORS),
        })
        .nullable()
        .describe("mot-clé posé en haut du cadre, ou null — rare, deux ou trois fois dans toute la vidéo"),
      fx: z
        .object({
          text: z.string(),
          kind: z.enum(FX_KINDS),
          x: z.number(),
          y: z.number(),
        })
        .nullable(),
    }),
  ),
});

export type StagingWire = z.infer<typeof stagingWireSchema>;

/** Durée estimée d'une ligne avant que la voix existe. */
export const estimateLineMs = (text: string) => (countWords(text) / WORDS_PER_SECOND) * 1000;

/**
 * Plafond de plans par ligne. Un plan sous 0,8 s est fusionné par
 * `buildTimeline` et son contenu est perdu : on le refuse dès la mise en scène.
 * La marge (÷ 1,1) absorbe l'écart entre l'estimation et la vraie voix.
 */
export const maxShotsForLine = (text: string) => Math.max(1, Math.floor(estimateLineMs(text) / (MIN_SHOT_MS * 1.1)));

export interface StagingResult {
  cast: Record<string, CharacterStyle>;
  specs: ShotSpec[];
  problems: string[];
}

const fmtIssue = (prefix: string, issue: z.core.$ZodIssue) =>
  `${prefix}${issue.path.length ? '.' + issue.path.join('.') : ''} : ${issue.message}`;

export function assembleStaging(
  wire: StagingWire,
  script: Script,
  input: Pick<ProjectInput, 'recurring'>,
): StagingResult {
  const problems: string[] = [];
  const known = new Map(script.characters.map((c) => [c.ref, c]));

  // --- Casting : les récurrents gardent leur apparence, quoi que dise Claude.
  const cast: Record<string, CharacterStyle> = {};
  for (const r of input.recurring) cast[r.ref] = r.style;
  for (const c of wire.cast) {
    if (cast[c.ref]) continue;
    const char = known.get(c.ref);
    if (!char) {
      problems.push(`cast : "${c.ref}" n'est pas un personnage du script (${[...known.keys()].join(', ')}).`);
      continue;
    }
    const parsed = characterStyleSchema.safeParse({ ...c, name: char.name });
    if (!parsed.success) parsed.error.issues.forEach((i) => problems.push(fmtIssue(`cast "${c.ref}"`, i)));
    else cast[c.ref] = parsed.data;
  }

  // --- Plans.
  const specs: ShotSpec[] = [];
  const perLine = new Map<number, number>();
  let prevLine = -1;

  wire.shots.forEach((w, i) => {
    const at = `plan ${i}`;
    const line = script.lines[w.line];
    if (!line) {
      problems.push(`${at} : line ${w.line} n'existe pas (0 à ${script.lines.length - 1}).`);
      return;
    }
    if (w.line < prevLine) {
      problems.push(`${at} : line ${w.line} après line ${prevLine}. Les plans suivent l'ordre du script.`);
    }
    prevLine = Math.max(prevLine, w.line);
    perLine.set(w.line, (perLine.get(w.line) ?? 0) + 1);

    for (const c of w.characters) {
      if (!known.has(c.ref)) problems.push(`${at} : le personnage "${c.ref}" n'est pas dans le script.`);
      else if (!cast[c.ref] && !wire.cast.some((x) => x.ref === c.ref)) {
        problems.push(`${at} : "${c.ref}" n'a pas d'apparence dans cast.`);
      }
    }

    const shot = shotSpecSchema.safeParse({
      ...w,
      shot_id: `s${String(specs.length + 1).padStart(2, '0')}`,
      line: line.text,
    });
    if (!shot.success) {
      shot.error.issues.forEach((iss) => problems.push(fmtIssue(at, iss)));
      return;
    }
    specs.push(shot.data);
  });

  script.lines.forEach((l, li) => {
    const n = perLine.get(li) ?? 0;
    if (n === 0) problems.push(`line ${li} n'a aucun plan : chaque ligne du script doit être illustrée.`);
    const max = maxShotsForLine(l.text);
    if (n > max) {
      problems.push(
        `line ${li} a ${n} plans pour ~${(estimateLineMs(l.text) / 1000).toFixed(1).replace('.', ',')} s de voix ; maximum ${max} ` +
          `(un plan dure au moins ${MIN_SHOT_MS} ms).`,
      );
    }
  });

  return { cast, specs, problems };
}
