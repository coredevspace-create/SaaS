import { NextResponse } from 'next/server';
import { regenerateVoiceIn } from '@/lib/api/contracts';
import { parseBody } from '@/lib/api/respond';
import { pipelineClient, rpcFailure } from '@/lib/api/rpc';

/** Régénère la voix off sur la dernière version du script, et recale les plans. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await parseBody(req, regenerateVoiceIn);
  if (!body.ok) return body.res;
  const client = await pipelineClient();
  if (!client.ok) return client.res;
  const { data, error } = await client.supabase.rpc('request_voice', { p_project: id });
  if (error) return rpcFailure(error);
  return NextResponse.json({ taskId: data }, { status: 202 });
}
