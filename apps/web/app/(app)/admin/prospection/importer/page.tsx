import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getViewer } from '@/lib/data/viewer';
import { fournisseursActifs } from '@/lib/crm/tiktok';
import { fr } from '@/messages/fr';
import { Importer } from './importer';

export const metadata: Metadata = { title: fr.crm.import.title, robots: { index: false } };

/**
 * Import d'abonnements. Réservé à l'administrateur : un non-admin reçoit un
 * 404, la page n'existe pas pour lui. Le contrôle est refait dans chaque
 * action serveur et par la RLS — c'est aussi cette page que le bouton du
 * navigateur ouvre, donc elle doit se défendre seule.
 */
export default async function ImporterPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();
  return <Importer providers={fournisseursActifs()} />;
}
