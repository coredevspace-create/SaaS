import type { Metadata } from 'next';
import { listCharacters } from '@/lib/data/projects';
import { getViewer } from '@/lib/data/viewer';
import { CHARACTER_LIMIT } from '@/lib/pricing';
import { fr } from '@/messages/fr';
import { CharacterManager } from './character-manager';

export const metadata: Metadata = { title: fr.characters.title };

export default async function PersonnagesPage() {
  const [viewer, characters] = await Promise.all([getViewer(), listCharacters()]);
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{fr.characters.title}</h1>
      <p className="mt-1 mb-6 text-sm text-muted">{fr.characters.lead}</p>
      <CharacterManager characters={characters} limit={CHARACTER_LIMIT[viewer?.plan ?? 'free']} />
    </div>
  );
}
