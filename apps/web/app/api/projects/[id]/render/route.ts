import { renderIn } from '@/lib/api/contracts';
import { requireProject } from '@/lib/api/guard';
import { fail, notImplemented, parseBody } from '@/lib/api/respond';
import { getProject } from '@/lib/data/projects';
import { getViewer } from '@/lib/data/viewer';
import { creditsFor } from '@/lib/pricing';

/**
 * Lance le rendu final : réserve les crédits puis crée le render_job.
 *
 * Le solde est vérifié ici pour donner une erreur claire, mais la VRAIE
 * garde est `reserve_credits` (transactionnelle, verrou sur profiles), qui
 * n'est exécutable que par le rôle service. STUB pour le reste.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id);
  if (!guard.ok) return guard.res;
  const body = await parseBody(req, renderIn);
  if (!body.ok) return body.res;

  const [viewer, detail] = await Promise.all([getViewer(), getProject(id)]);
  if (!viewer || !detail) return fail(404, { error: 'not_found', message: 'projet introuvable' });
  const cost = creditsFor(detail.project.duration_s, body.data.quality);
  if (viewer.balance < cost) {
    return fail(402, { error: 'insufficient_credits', message: `${cost} crédits requis, ${viewer.balance} disponibles` });
  }
  return notImplemented(
    'Le lancement du rendu n’est pas encore branché.',
    'rôle service : insert render_jobs, reserve_credits(project, job), message de file vers le worker de rendu',
  );
}
