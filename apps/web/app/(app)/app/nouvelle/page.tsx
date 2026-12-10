import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/page-header';
import { getRenderTimeRatios, listCharacters } from '@/lib/data/projects';
import { getViewer } from '@/lib/data/viewer';
import { generationConfiguree } from '@/lib/ia/disponibilite';
import { listerVoix } from '@/lib/data/voices';
import { listerDecors } from '@/lib/catalogue/decors';
import { readRenderConfig } from '@storybloc/shared';
import { fr } from '@/messages/fr';
import { NewVideoForm } from './new-video-form';

export const metadata: Metadata = { title: fr.create.title };

export default async function NouvellePage({ searchParams }: { searchParams: Promise<{ idee?: string }> }) {
  const { idee } = await searchParams;
  const [viewer, characters, ratios, voix, decors] = await Promise.all([getViewer(), listCharacters(), getRenderTimeRatios(), listerVoix(), listerDecors()]);
  // Lu côté serveur : la même configuration que celle du worker, jamais une
  // hypothèse d'architecture écrite dans l'écran.
  const renderConfig = readRenderConfig();
  return (
    <>
      <PageHeader title={fr.create.title} lead={fr.create.lead} />
      <NewVideoForm balance={viewer?.balance ?? 0} unlimited={viewer?.isAdmin ?? false} generationDispo={generationConfiguree()} plan={viewer?.plan ?? 'free'} characters={characters} voix={voix} decors={decors} defaultIdea={idee?.slice(0, 600) ?? ''} ratios={ratios} renderConfig={renderConfig} />
    </>
  );
}
