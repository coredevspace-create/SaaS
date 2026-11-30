import { z } from 'zod';
import { BEATS, TONES, WORDS_PER_SECOND } from './catalog.ts';
import { characterStyleSchema } from './schema.ts';

/**
 * Étape 1 du pipeline : le script.
 *
 * Ce fichier ne contient que des données et des règles pures, sans appel
 * réseau : il est partagé entre le worker (qui valide la sortie de Claude) et
 * l'application web (qui valide les modifications faites dans l'éditeur de
 * storyboard). Une ligne réécrite à la main passe par les mêmes règles qu'une
 * ligne écrite par Claude.
 */

export const DURATIONS_S = [30, 60, 90, 120] as const;

/** Ref d'un personnage : identifiant stable, minuscule, réutilisable entre vidéos. */
export const refSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,23}$/, 'ref attendu : minuscules, chiffres et _, ex. "moi", "la_prof"');

/** Ce que l'utilisateur saisit sur l'écran « Nouvelle vidéo ». */
export const projectInputSchema = z.object({
  idea: z.string().trim().min(10, 'idée trop courte').max(600, 'idée trop longue (3 phrases max)'),
  durationS: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(120)]),
  tone: z.enum(TONES),
  language: z.literal('fr').default('fr'),
  /** Personnages récurrents de l'utilisateur, apparence figée. */
  recurring: z
    .array(z.object({ ref: refSchema, role: z.string().max(120), style: characterStyleSchema }))
    .max(6)
    .default([]),
});

export const scriptLineSchema = z.object({
  text: z.string().trim().min(1).max(240),
  beat: z.enum(BEATS),
});

export const scriptCharacterSchema = z.object({
  ref: refSchema,
  name: z.string().min(1).max(24),
  /** Une phrase, relue par l'étape 2 pour choisir l'apparence et le jeu. */
  role: z.string().min(1).max(160),
});

export const scriptSchema = z.object({
  title: z.string().trim().min(3).max(80),
  lines: z.array(scriptLineSchema).min(3).max(80),
  characters: z.array(scriptCharacterSchema).min(1).max(6),
  description: z.string().trim().min(10).max(300),
  hashtags: z.array(z.string().regex(/^[\p{L}\p{N}_]+$/u, 'hashtag sans # ni espace')).min(3).max(8),
});

export type ProjectInput = z.infer<typeof projectInputSchema>;
export type ScriptLine = z.infer<typeof scriptLineSchema>;
export type ScriptCharacter = z.infer<typeof scriptCharacterSchema>;
export type Script = z.infer<typeof scriptSchema>;

export const countWords = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/**
 * Fourchette de mots acceptée pour une durée cible : ±8 %. Le critère
 * d'acceptation est « 60 s ± 5 s » ; ±8 % de mots laisse un peu de marge pour
 * la variation de débit de la voix elle-même.
 */
export function wordBudget(durationS: number) {
  const target = Math.round(durationS * WORDS_PER_SECOND);
  return { target, min: Math.floor(target * 0.92), max: Math.ceil(target * 1.08) };
}

/** Une phrase par idée : au-delà, la ligne ne tient plus dans un plan de 1 à 2 s. */
export const MAX_WORDS_PER_LINE = 16;

/**
 * Règles éditoriales du §6 qui ne s'expriment pas en JSON Schema.
 * Renvoie la liste des problèmes, en français, prête à être renvoyée à Claude
 * pour la relance — ou affichée dans l'éditeur.
 */
export function checkScript(script: Script, input: Pick<ProjectInput, 'durationS' | 'recurring'>): string[] {
  const problems: string[] = [];
  const words = script.lines.reduce((n, l) => n + countWords(l.text), 0);
  const budget = wordBudget(input.durationS);
  if (words < budget.min || words > budget.max) {
    problems.push(
      `le script fait ${words} mots ; pour ${input.durationS} s il en faut entre ${budget.min} et ${budget.max} ` +
        `(cible ${budget.target}). ${words < budget.min ? 'Ajoute' : 'Retire'} des lignes plutôt que d'allonger les phrases.`,
    );
  }

  script.lines.forEach((l, i) => {
    const n = countWords(l.text);
    if (n > MAX_WORDS_PER_LINE) {
      problems.push(`ligne ${i} : ${n} mots, maximum ${MAX_WORDS_PER_LINE}. Coupe-la en deux lignes.`);
    }
  });

  const beats = script.lines.map((l) => l.beat);
  if (beats[0] !== 'accroche') problems.push('la première ligne doit être l\'accroche (beat "accroche").');
  if (beats.filter((b) => b === 'accroche').length > 2) problems.push('l\'accroche tient en 1 ou 2 lignes maximum.');
  if (!beats.includes('tension')) problems.push('aucune ligne de tension.');
  if (!beats.includes('chute')) problems.push('aucune chute.');
  // L'ordre des temps narratifs ne recule jamais.
  for (let i = 1; i < beats.length; i++) {
    if (BEATS.indexOf(beats[i]!) < BEATS.indexOf(beats[i - 1]!)) {
      problems.push(`ligne ${i} : le beat "${beats[i]}" vient après "${beats[i - 1]}", l'ordre est ${BEATS.join(' → ')}.`);
      break;
    }
  }

  const refs = script.characters.map((c) => c.ref);
  if (new Set(refs).size !== refs.length) problems.push('deux personnages ont le même ref.');
  for (const r of input.recurring) {
    const c = script.characters.find((c) => c.ref === r.ref);
    if (c && c.name !== r.style.name) {
      problems.push(`le personnage récurrent "${r.ref}" s'appelle "${r.style.name}", pas "${c.name}".`);
    }
  }
  return problems;
}
