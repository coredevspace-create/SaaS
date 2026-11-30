import { regenerateSceneIn } from '@/lib/api/contracts';
import { requireProject } from '@/lib/api/guard';
import { notImplemented, parseBody } from '@/lib/api/respond';

/**
 * Régénère une scène (gratuit, 5 fois par projet, §9). STUB.
 *
 * À brancher : un appel worker qui relance stageScript sur la seule ligne
 * concernée, et un compteur de régénérations — le schéma n'en a pas : à
 * ajouter sur `projects` (ex. regenerations integer) et à incrémenter côté
 * service pour que le plafond ne soit pas contournable depuis le client.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id);
  if (!guard.ok) return guard.res;
  const body = await parseBody(req, regenerateSceneIn);
  if (!body.ok) return body.res;
  return notImplemented('La régénération de scène n’est pas encore branchée.', 'worker : stageScript sur une ligne + colonne projects.regenerations');
}
