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
    <CharacterManager characters={characters} limit={CHARACTER_LIMIT[viewer?.plan ?? 'free']} />
  );
}
