import { z } from 'zod';
import { CAPTION_STYLES, RENDERED_SETS, TONES, VOICES } from './catalog.ts';
import { DURATIONS_S } from './script.ts';

/**
 * Réponses du parcours /start.
 *
 * Les champs reprennent ceux de `projects` : au bout du parcours, ces réponses
 * se transforment en projet sans traduction. Si la table change, ce schéma
 * casse à la compilation plutôt que silencieusement au paiement.
 *
 * Tout est optionnel, parce que le parcours est repris en cours de route :
 * `startAnswersCompleteSchema` vérifie qu'il ne manque rien AVANT le paywall.
 */

export const PLATFORMS = ['tiktok', 'reels', 'shorts', 'debutant'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABELS: Record<Platform, string> = {
  tiktok: 'TikTok',
  reels: 'Instagram Reels',
  shorts: 'YouTube Shorts',
  debutant: 'Je débute, peu importe',
};

export const startAnswersSchema = z.object({
  platform: z.enum(PLATFORMS).optional(),
  tone: z.enum(TONES).optional(),
  /** null = laisser l'IA choisir. `undefined` = pas encore répondu. */
  set: z.enum(RENDERED_SETS as unknown as [string, ...string[]]).nullable().optional(),
  durationS: z.union(DURATIONS_S.map((d) => z.literal(d)) as unknown as [z.ZodLiteral<30>, z.ZodLiteral<60>, z.ZodLiteral<90>, z.ZodLiteral<120>]).optional(),
  voice: z.enum(VOICES.map((v) => v.id) as [string, ...string[]]).optional(),
  mode: z.enum(['idea', 'script']).optional(),
  idea: z.string().trim().max(600).optional(),
  script: z.string().trim().max(4000).optional(),
  captionStyle: z.enum(CAPTION_STYLES).default('reference'),
});

export type StartAnswers = z.infer<typeof startAnswersSchema>;

/** Ce que le paywall exige : un projet générable, pas un formulaire à moitié rempli. */
export const startAnswersCompleteSchema = startAnswersSchema
  .required({ platform: true, tone: true, durationS: true, voice: true, mode: true })
  .superRefine((v, ctx) => {
    if (v.set === undefined) ctx.addIssue({ code: 'custom', path: ['set'], message: 'décor non choisi' });
    if (v.mode === 'idea' && (v.idea?.length ?? 0) < 10) {
      ctx.addIssue({ code: 'custom', path: ['idea'], message: 'idée trop courte' });
    }
    if (v.mode === 'script' && (v.script?.length ?? 0) < 40) {
      ctx.addIssue({ code: 'custom', path: ['script'], message: 'script trop court' });
    }
  });

/** Ordre des écrans. L'URL porte l'identifiant, pas un index : insérer une
 *  question ne doit pas invalider les liens déjà partagés. */
export const START_STEPS = [
  'accueil',
  'plateforme',
  'ton',
  'decor',
  'duree',
  'voix',
  'idee',
  'recap',
] as const;
export type StartStep = (typeof START_STEPS)[number];

export const isStartStep = (s: string | null | undefined): s is StartStep =>
  Boolean(s) && (START_STEPS as readonly string[]).includes(s!);

/** Progression affichée : l'accueil ne compte pas, le récap est la fin. */
export const stepProgress = (step: StartStep) => {
  const i = START_STEPS.indexOf(step);
  return Math.round((i / (START_STEPS.length - 1)) * 100);
};
