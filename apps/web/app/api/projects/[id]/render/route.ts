import { NextResponse } from 'next/server';
import { renderIn } from '@/lib/api/contracts';
import { parseBody } from '@/lib/api/respond';
import { pipelineClient, rpcFailure } from '@/lib/api/rpc';

/**
 * Lance le rendu final. `request_render` fait tout dans une transaction :
 * création du render_job, réservation des crédits (reserve_credits, verrou
 * sur le profil), mise en file. Solde insuffisant → 402, et rien n'est créé.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await parseBody(req, renderIn);
  if (!body.ok) return body.res;
  const client = await pipelineClient();
  if (!client.ok) return client.res;
  const { data, error } = await client.supabase.rpc('request_render', { p_project: id });
  if (error) return rpcFailure(error);
  const row = data?.[0];
  if (!row) return NextResponse.json({ error: 'server_error', message: 'réponse vide' }, { status: 500 });
  return NextResponse.json({ jobId: row.job_id, creditsReserved: row.credits, taskId: row.task_id });
}
