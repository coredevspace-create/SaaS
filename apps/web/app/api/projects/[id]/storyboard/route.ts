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
  // `ia: true` : sans les clés OpenAI et Anthropic, la tâche échouerait chez
  // le worker. On répond « Bientôt disponible » avant de la mettre en file.
  const client = await pipelineClient({ ia: true });
  if (!client.ok) return client.res;
  const { data, error } = await client.supabase.rpc('request_storyboard', { p_project: id, p_payload: body.data });
  if (error) return rpcFailure(error);

  /* Les personnages récurrents choisis à la création repartaient jusqu'ici
     dans le seul payload de la tâche, c'est-à-dire dans une file de travail.
     On enregistre aussi le lien, pour que la fiche d'un personnage puisse
     dire dans quelles histoires il apparaît (project_characters).
     `upsert` : relancer un storyboard ne doit pas échouer sur la clé
     primaire. Un échec ici ne fait PAS échouer le lancement — la tâche est
     déjà en file, et perdre un lien d'affichage ne vaut pas perdre la
     vidéo. */
  if (body.data.characterIds.length) {
    await client.supabase
      .from('project_characters')
      .upsert(
        body.data.characterIds.map((character_id) => ({ project_id: id, character_id })),
        { onConflict: 'project_id,character_id', ignoreDuplicates: true },
      );
  }

  return NextResponse.json({ taskId: data }, { status: 202 });
}
