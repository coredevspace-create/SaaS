import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getProject, getRenderTimeRatios } from '@/lib/data/projects';
import { readRenderConfig } from '@storybloc/shared';
import { estimateRender } from '@/lib/estimate';
import { isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import { fr } from '@/messages/fr';
import { RenderProgress } from './render-progress';

export const metadata: Metadata = { title: fr.render.title };

export default async function RenduPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, ratios] = await Promise.all([getProject(id), getRenderTimeRatios()]);
  if (!detail) notFound();
  if (!detail.job) redirect(`/app/projets/${id}`);
  if (detail.job.stage === 'done') redirect(`/app/projets/${id}/video`);
  const { id: jobId, stage, progress, started_at, error } = detail.job;
  // Fourchette de départ : tant que l'avancement est trop faible pour être
  // extrapolé, l'écran n'affichait AUCUNE durée. Mieux vaut une fourchette
  // prudente qu'un silence devant une barre qui ne bouge pas.
  const initialEta = estimateRender(detail.project.duration_s, ratios, readRenderConfig()).label;
  return (
    <div className="pt-4">
      <p className="mb-4 text-center text-sm font-semibold text-muted">{detail.title}</p>
      <RenderProgress
        projectId={id}
        initial={{ id: jobId, stage, progress: Number(progress), started_at, error }}
        realtime={isSupabaseConfigured() && !isFixtureMode()}
        initialEta={initialEta}
      />
    </div>
  );
}
