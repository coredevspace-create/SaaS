import { storyboardIn } from '@/lib/api/contracts';
import { requireProject } from '@/lib/api/guard';
import { notImplemented, parseBody } from '@/lib/api/respond';

/**
 * Lance les étapes 1 et 2 du pipeline (modération de l'idée, script, mise en
 * scène). STUB : le worker n'écoute encore aucune file.
 *
 * À brancher : insérer un message dans une file Supabase (pgmq) que le worker
 * consomme, passer projects.status à 'scripting', puis le worker écrit
 * `scripts` et `shots` et passe le projet en 'storyboard'.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id);
  if (!guard.ok) return guard.res;
  const body = await parseBody(req, storyboardIn);
  if (!body.ok) return body.res;
  return notImplemented(
    'La génération du storyboard n’est pas encore branchée.',
    'file de jobs (pgmq) + consommateur dans apps/worker (writeScript, stageScript) qui écrit scripts/shots et met projects.status à jour',
  );
}
