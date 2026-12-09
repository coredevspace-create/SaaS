import type { Metadata } from 'next';
import { listerFiches } from '@/lib/data/characters';
import { listerVoix } from '@/lib/data/voices';
import { getViewer } from '@/lib/data/viewer';
import { cleConfiguree } from '@/lib/images/gemini';
import { CHARACTER_LIMIT } from '@/lib/pricing';
import { fr } from '@/messages/fr';
import { CharacterManager } from './character-manager';

export const metadata: Metadata = { title: fr.characters.title };

export default async function PersonnagesPage() {
  const [viewer, fiches, voix] = await Promise.all([getViewer(), listerFiches(), listerVoix()]);
  return (
    <CharacterManager
      fiches={fiches}
      voix={voix}
      limit={CHARACTER_LIMIT[viewer?.plan ?? 'free']}
      /* La génération d'images est annoncée comme indisponible plutôt que
         proposée pour échouer : le bouton n'apparaît pas si la clé manque. */
      imagesDispo={cleConfiguree()}
    />
  );
}
