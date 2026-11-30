import { regenerateVoiceIn } from '@/lib/api/contracts';
import { requireProject } from '@/lib/api/guard';
import { notImplemented, parseBody } from '@/lib/api/respond';

/** Régénère la voix off (étape 3). STUB : à confier au worker (synthesize + buildTimeline). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id);
  if (!guard.ok) return guard.res;
  const body = await parseBody(req, regenerateVoiceIn);
  if (!body.ok) return body.res;
  return notImplemented('La régénération de la voix n’est pas encore branchée.', 'worker : apps/worker/src/voice.ts + bucket audio');
}
