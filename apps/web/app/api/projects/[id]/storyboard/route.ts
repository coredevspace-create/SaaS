import { NextResponse } from 'next/server';
import { storyboardIn } from '@/lib/api/contracts';
import { parseBody } from '@/lib/api/respond';
import { pipelineClient, rpcFailure } from '@/lib/api/rpc';

/**
 * Lance les étapes 0 à 3 du pipeline (modération, script, mise en scène, voix).
 * Met une tâche en file (`request_storyboard`) que le worker consomme ; le
 * client suit ensuite /status jusqu'à `projects.status = 'storyboard'`.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await parseBody(req, storyboardIn);
  if (!body.ok) return body.res;
  const client = await pipelineClient();
  if (!client.ok) return client.res;
  const { data, error } = await client.supabase.rpc('request_storyboard', { p_project: id, p_payload: body.data });
  if (error) return rpcFailure(error);
  return NextResponse.json({ taskId: data }, { status: 202 });
}
