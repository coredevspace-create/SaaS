import type { Metadata } from 'next';
import { listerFiches } from '@/lib/data/characters';
import { listerModeles } from '@/lib/catalogue/personnages';
import { listerVoix } from '@/lib/data/voices';
import { getViewer } from '@/lib/data/viewer';
import { generationActivee } from '@/lib/images/gemini';
import { CHARACTER_LIMIT } from '@/lib/pricing';
import { fr } from '@/messages/fr';
import { CharacterManager } from './character-manager';

export const metadata: Metadata = { title: fr.characters.title };

export default async function PersonnagesPage() {
  const [viewer, fiches, modeles, voix] = await Promise.all([getViewer(), listerFiches(), listerModeles(), listerVoix()]);
  return (
    <CharacterManager
      fiches={fiches}
      modeles={modeles}
      voix={voix}
      limit={CHARACTER_LIMIT[viewer?.plan ?? 'free']}
      /* Fermée par défaut depuis la bibliothèque fixe : le bouton n'apparaît
         que si IMAGE_GENERATION_ENABLED est posé ET la clé présente. */
      imagesDispo={generationActivee()}
    />
  );
}
