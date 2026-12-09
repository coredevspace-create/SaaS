import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/app/page-header';
import { getViewer } from '@/lib/data/viewer';
import { listerModelesAdmin } from '@/lib/catalogue/personnages';
import { listerVoix } from '@/lib/data/voices';
import { fr } from '@/messages/fr';
import { CatalogueModeles } from './catalogue';

export const metadata: Metadata = { title: fr.catalogue.title, robots: { index: false } };

/**
 * Administration de la bibliothèque de personnages.
 *
 * Le rôle est lu dans `app_metadata` du JWT vérifié, que l'utilisateur ne
 * peut pas modifier. Un non-admin reçoit un 404 : la page n'existe pas pour
 * lui.
 */
export default async function AdminCataloguePersonnagesPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const [modeles, voix] = await Promise.all([listerModelesAdmin(), listerVoix()]);

  return (
    <div className="space-y-6">
      <PageHeader title={fr.catalogue.title} lead={fr.catalogue.lead} className="mb-0" />
      <CatalogueModeles modeles={modeles} voix={voix} />
      <p className="rounded-xl border border-line bg-raised/60 px-4 py-3 text-[13px] text-muted">{fr.catalogue.docNote}</p>
    </div>
  );
}
