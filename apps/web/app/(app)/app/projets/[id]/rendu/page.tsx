import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getProject } from '@/lib/data/projects';
import { isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import { fr } from '@/messages/fr';
import { RenderProgress } from './render-progress';

export const metadata: Metadata = { title: fr.render.title };

export default async function RenduPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getProject(id);
  if (!detail) notFound();
  if (!detail.job) redirect(`/app/projets/${id}`);
  if (detail.job.stage === 'done') redirect(`/app/projets/${id}/video`);
  const { id: jobId, stage, progress, started_at, error } = detail.job;
  return (
    <div className="pt-4">
      <p className="mb-4 text-center text-sm font-semibold text-muted">{detail.title}</p>
      <RenderProgress
        projectId={id}
        initial={{ id: jobId, stage, progress: Number(progress), started_at, error }}
        realtime={isSupabaseConfigured() && !isFixtureMode()}
      />
    </div>
  );
}
