import { NextResponse } from 'next/server';
import { requireProject } from '@/lib/api/guard';
import { getProject } from '@/lib/data/projects';

/** Statut courant d'un projet (lecture RLS). Sert au repli quand le temps réel n'est pas disponible. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id);
  if (!guard.ok) return guard.res;
  const d = await getProject(id);
  return NextResponse.json({ status: d?.project.status ?? 'draft', stage: d?.job?.stage ?? null, progress: Number(d?.job?.progress ?? 0) });
}
