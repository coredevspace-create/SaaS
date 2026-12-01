import type { Metadata } from 'next';
import { getRenderTimeRatios, listCharacters } from '@/lib/data/projects';
import { getViewer } from '@/lib/data/viewer';
import { readRenderConfig } from '@storybloc/shared';
import { fr } from '@/messages/fr';
import { NewVideoForm } from './new-video-form';

export const metadata: Metadata = { title: fr.create.title };

export default async function NouvellePage({ searchParams }: { searchParams: Promise<{ idee?: string }> }) {
  const { idee } = await searchParams;
  const [viewer, characters, ratios] = await Promise.all([getViewer(), listCharacters(), getRenderTimeRatios()]);
  // Lu côté serveur : la même configuration que celle du worker, jamais une
  // hypothèse d'architecture écrite dans l'écran.
  const renderConfig = readRenderConfig();
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{fr.create.title}</h1>
      <p className="mt-1 mb-8 max-w-2xl text-sm text-muted">{fr.create.lead}</p>
      <NewVideoForm balance={viewer?.balance ?? 0} plan={viewer?.plan ?? 'free'} characters={characters} defaultIdea={idee?.slice(0, 600) ?? ''} ratios={ratios} renderConfig={renderConfig} />
    </div>
  );
}
