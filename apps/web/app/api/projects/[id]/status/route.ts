import { NextResponse } from 'next/server';
import { requireProject } from '@/lib/api/guard';
import { getProject } from '@/lib/data/projects';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';

/**
 * Statut courant d'un projet et de ses tâches (lecture RLS). Sert aux écrans
 * de génération et à l'éditeur pour savoir quand une tâche est finie.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id);
  if (!guard.ok) return guard.res;
  const d = await getProject(id);

  let tasks: { id: string; kind: string; status: string; error: string | null; createdAt: string }[] = [];
  if (!isFixtureMode()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('pipeline_tasks')
      .select('id, kind, status, error, created_at')
      .eq('project_id', id)
      .order('created_at', { ascending: false })
      .limit(20);
    const seen = new Set<string>();
    tasks = (data ?? [])
      .filter((t) => !seen.has(t.kind) && seen.add(t.kind))
      .map((t) => ({ id: t.id, kind: t.kind, status: t.status, error: t.error, createdAt: t.created_at }));
  }
  return NextResponse.json({ status: d?.project.status ?? 'draft', stage: d?.job?.stage ?? null, progress: Number(d?.job?.progress ?? 0), tasks });
}
