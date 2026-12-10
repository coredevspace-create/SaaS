import { NextResponse } from 'next/server';
import { regenerateSceneIn } from '@/lib/api/contracts';
import { parseBody } from '@/lib/api/respond';
import { pipelineClient, rpcFailure } from '@/lib/api/rpc';

/**
 * Régénère une scène (gratuit, 5 fois par projet, §9). Le compteur est
 * incrémenté en base par `request_scene_regeneration`, de façon atomique :
 * le plafond ne se contourne pas depuis le client.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await ctx.params;
  const body = await parseBody(req, regenerateSceneIn);
  if (!body.ok) return body.res;
  // Refaire une scène, c'est rappeler Claude : mêmes clés, même garde.
  const client = await pipelineClient({ ia: true });
  if (!client.ok) return client.res;
  const { data, error } = await client.supabase.rpc('request_scene_regeneration', {
    p_project: id,
    p_shot: sceneId,
    p_instruction: body.data.instruction ?? null,
  });
  if (error) return rpcFailure(error);
  return NextResponse.json({ taskId: data }, { status: 202 });
}
