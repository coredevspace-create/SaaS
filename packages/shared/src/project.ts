import { z } from 'zod';
import { CAPTION_STYLES, RENDERED_SETS, VOICE_ID_RE } from './catalog.ts';
import { projectInputSchema } from './script.ts';

/**
 * Formulaire « Nouvelle vidéo » (§4) et contrat de création de projet.
 * Réutilise les champs de `projectInputSchema` (idée, durée, ton) : un seul
 * endroit fixe les bornes, que l'idée vienne du web ou du worker.
 */
export const newProjectSchema = projectInputSchema
  .pick({ durationS: true, tone: true })
  .extend({
    mode: z.enum(['idea', 'script']),
    idea: z.string().trim().max(600, 'idée trop longue (3 phrases max)'),
    /** Script fourni par l'utilisateur, en mode « j'ai déjà mon script ». */
    script: z.string().trim().max(4000, 'script trop long').optional(),
    /** Identifiant ElevenLabs. L'existence et l'activité de la voix sont
     *  vérifiées en base par l'action serveur, pas ici (cf. VOICE_ID_RE). */
    voice: z.string().trim().regex(VOICE_ID_RE, 'voix invalide'),
    /** null = laisser l'IA choisir. Clé MOTEUR : c'est elle qui rend. */
    set: z.enum(RENDERED_SETS as unknown as [string, ...string[]]).nullable(),
    /**
     * Fiche du catalogue de décors choisie, quand l'écran en propose une.
     *
     * Elle ne remplace pas `set` : `set` est ce que le moteur dessine, et
     * reste la seule chose dont dépend le rendu. `decorId` n'est que la
     * provenance — le nom et la vignette que la personne a vus. L'action
     * serveur RELIT la fiche pour en tirer la clé moteur, au lieu de croire
     * celle que le navigateur annonce : sans ça, poster `set` à la main
     * contournerait le catalogue fermé.
     */
    decorId: z.uuid().nullable().optional(),
    captionStyle: z.enum(CAPTION_STYLES),
    /** Mode qualité max (Opus) : 1,5 crédit par tranche de 30 s, offre Pro. */
    quality: z.boolean(),
    characterIds: z.array(z.uuid()).max(6),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'idea') {
      const r = projectInputSchema.shape.idea.safeParse(v.idea);
      if (!r.success) ctx.addIssue({ code: 'custom', path: ['idea'], message: r.error.issues[0]?.message ?? 'idée invalide' });
    } else if (!v.script || v.script.split(/\s+/).length < 20) {
      ctx.addIssue({ code: 'custom', path: ['script'], message: 'script trop court (20 mots minimum)' });
    }
  });

export type NewProject = z.infer<typeof newProjectSchema>;
