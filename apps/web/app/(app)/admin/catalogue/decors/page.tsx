import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/app/page-header';
import { getViewer } from '@/lib/data/viewer';
import { decorsSansFiche, listerDecorsAdmin } from '@/lib/catalogue/decors';
import { fr } from '@/messages/fr';
import { CatalogueDecors } from './catalogue';

export const metadata: Metadata = { title: fr.decors.title, robots: { index: false } };

/**
 * Administration de la bibliothèque de décors.
 *
 * Le rôle est lu dans `app_metadata` du JWT vérifié, que l'utilisateur ne
 * peut pas modifier. Un non-admin reçoit un 404 : la page n'existe pas pour
 * lui.
 */
export default async function AdminCatalogueDecorsPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const decors = await listerDecorsAdmin();
  const manquants = decorsSansFiche(decors).map((m) => m.label);

  return (
    <div className="space-y-6">
      <PageHeader title={fr.decors.title} lead={fr.decors.lead} className="mb-0" />
      <CatalogueDecors decors={decors} manquants={manquants} />
      <p className="rounded-xl border border-line bg-raised/60 px-4 py-3 text-[13px] text-muted">{fr.decors.docNote}</p>
    </div>
  );
}
