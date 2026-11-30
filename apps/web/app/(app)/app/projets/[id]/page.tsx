import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Clapperboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fixtureCast, getProject } from '@/lib/data/projects';
import { getViewer } from '@/lib/data/viewer';
import { IN_PROGRESS } from '@/lib/status';
import { creditsFor } from '@/lib/pricing';
import { isFixtureMode } from '@/lib/supabase/env';
import { fr } from '@/messages/fr';
import { StoryboardEditor } from './editor';

export const metadata: Metadata = { title: 'Storyboard' };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, viewer] = await Promise.all([getProject(id), getViewer()]);
  if (!detail) notFound();

  // Un rendu en cours ou terminé a son propre écran.
  if (IN_PROGRESS.includes(detail.status) && detail.status !== 'scripting') redirect(`/app/projets/${id}/rendu`);

  if (detail.scenes.length === 0) {
    const S = fr.storyboard;
    return (
      <div className="mx-auto mt-12 flex max-w-md flex-col items-center text-center">
        <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
          <Clapperboard aria-hidden className="size-7" />
        </span>
        <h1 className="h3 mt-5">{S.emptyTitle}</h1>
        <p className="mt-2 text-sm text-muted">{S.emptyText}</p>
        <p className="mt-1 text-sm font-medium">{detail.title}</p>
        <Button asChild size="md" className="mt-6">
          <Link href={`/app/projets/${id}/generation`}>{S.emptyCta}</Link>
        </Button>
      </div>
    );
  }

  // Le casting n'a pas de table dédiée par projet dans le schéma : il est
  // reconstitué depuis les personnages de l'utilisateur. En aperçu, celui de
  // la vraie timeline.
  const cast = isFixtureMode() ? fixtureCast() : {};

  return (
    <StoryboardEditor
      projectId={id}
      title={detail.title}
      scenes={detail.scenes}
      cast={cast}
      audioUrl={isFixtureMode() ? '/examples/narration-cheval.mp3' : null}
      regenerations={detail.regenerations}
      cost={creditsFor(detail.project.duration_s)}
      balance={viewer?.balance ?? 0}
      quality={false}
    />
  );
}
