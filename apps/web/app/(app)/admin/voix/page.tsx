import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/app/page-header';
import { getViewer } from '@/lib/data/viewer';
import { listerPourAdmin } from '@/lib/data/voices';
import { PHRASE_ECHANTILLON, SAMPLE_MODEL, cleConfiguree } from '@/lib/voices/elevenlabs';
import { fr, t } from '@/messages/fr';
import { CatalogueVoix } from './catalogue';

export const metadata: Metadata = { title: fr.voices.adminTitle, robots: { index: false } };

const V = fr.voices;

/**
 * Administration des voix.
 *
 * Le rôle est lu dans `app_metadata` du JWT vérifié, que l'utilisateur ne peut
 * pas modifier. Un non-admin reçoit un 404 : la page n'existe pas pour lui.
 */
export default async function AdminVoixPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const voix = await listerPourAdmin();
  const cle = cleConfiguree();

  return (
    <div className="space-y-8">
      <PageHeader title={V.adminTitle} lead={V.adminLead} className="mb-0" />

      {/* Sans clé, la vérification d'un identifiant et la génération d'un
          extrait sont impossibles : on le dit avant que l'admin ne l'essaie. */}
      {!cle && (
        <p role="alert" className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
          {V.noKey}
        </p>
      )}

      <CatalogueVoix voix={voix} cle={cle} />

      <section className="rounded-xl border border-line bg-raised/60 p-4 text-[13px] text-muted">
        <p className="font-semibold text-fg">{V.samplePhrase}</p>
        <p className="mt-1 italic">« {PHRASE_ECHANTILLON} »</p>
        <p className="mt-2">{t(V.sampleModel, { model: SAMPLE_MODEL })}</p>
        <p className="mt-1">{t(V.sampleCost, { chars: PHRASE_ECHANTILLON.length })}</p>
      </section>
    </div>
  );
}
