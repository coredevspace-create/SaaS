import { redirect } from 'next/navigation';
import { isStartStep } from '@storybloc/shared';
import { StartFlow } from '@/components/start/flow';

/**
 * Un écran par valeur de `?etape=`.
 *
 * L'URL porte l'identifiant de l'étape et non un index : le bouton retour du
 * navigateur fonctionne, un lien partagé reste valable, et insérer une
 * question plus tard n'invalide pas les URL existantes.
 */
export default async function StartPage({
  searchParams,
}: { searchParams: Promise<{ etape?: string }> }) {
  const { etape } = await searchParams;
  if (!etape) redirect('/start?etape=accueil');
  if (!isStartStep(etape)) redirect('/start?etape=accueil');
  return <StartFlow step={etape} />;
}
