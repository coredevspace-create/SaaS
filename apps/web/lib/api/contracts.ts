import { z } from 'zod';

/**
 * Contrats des routes API. Chaque route valide son entrée avec ces schémas et
 * renvoie une sortie de la forme décrite — y compris les routes encore
 * « stub » (501), pour que le front et le worker se branchent sur le même
 * contrat le jour où l'implémentation arrive.
 */

export const apiError = z.object({
  error: z.enum([
    'not_implemented',
    'invalid_input',
    'unauthorized',
    'not_found',
    'insufficient_credits',
    'not_configured',
    'forbidden',
    'conflict',
    'limit_reached',
    'server_error',
  ]),
  message: z.string(),
  /** Pour les 501 : ce qui manque côté serveur ou worker. */
  needs: z.string().optional(),
});
export type ApiError = z.infer<typeof apiError>;

// POST /api/projects/[id]/storyboard — étapes 1 et 2 du pipeline (script + mise en scène).
export const storyboardIn = z.object({
  quality: z.boolean(),
  script: z.string().trim().max(4000).optional(),
  characterIds: z.array(z.uuid()).max(6),
});
export const storyboardOut = z.object({ taskId: z.uuid() });

// POST /api/projects/[id]/scenes/[sceneId]/regenerate
export const regenerateSceneIn = z.object({ instruction: z.string().trim().max(300).optional() });
export const regenerateSceneOut = z.object({ taskId: z.uuid() });

// POST /api/projects/[id]/voice
export const regenerateVoiceIn = z.object({});
export const regenerateVoiceOut = z.object({ taskId: z.uuid() });

// POST /api/projects/[id]/render — réserve les crédits et crée le render_job.
// La qualité n'est plus passée ici : elle est sur projects.quality, fixée à la
// création, et c'est elle que la réservation facture.
export const renderIn = z.object({});
export const renderOut = z.object({ jobId: z.uuid(), creditsReserved: z.number().int(), taskId: z.uuid() });

// GET /api/projects/[id]/status
export const statusOut = z.object({
  status: z.string(),
  stage: z.string().nullable(),
  progress: z.number(),
  /** Dernière tâche de chaque type : l'écran suit la sienne et affiche son erreur. */
  tasks: z.array(z.object({ id: z.string(), kind: z.string(), status: z.string(), error: z.string().nullable(), createdAt: z.string() })),
});

// GET /api/projects/[id]/downloads
export const downloadsOut = z.object({ mp4: z.string().nullable(), srt: z.string().nullable(), expiresIn: z.number() });

// POST /api/stripe/checkout
// Le pack ponctuel n'est plus vendu : plus d'écran, donc plus d'entrée au
// contrat. Les lignes `pack` déjà écrites dans credit_ledger restent lisibles
// (voir fr.billing.reasons) — on ne réécrit pas l'historique d'un achat.
export const checkoutIn = z.object({
  kind: z.literal('subscription'),
  plan: z.enum(['starter', 'createur', 'pro']),
  period: z.enum(['mensuel', 'annuel']),
});
export const checkoutOut = z.object({ url: z.url() });

// POST /api/stripe/portal
export const portalOut = z.object({ url: z.url() });
