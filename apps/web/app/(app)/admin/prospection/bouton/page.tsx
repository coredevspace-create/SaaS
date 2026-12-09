import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Info, ShieldCheck, Smartphone } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { getViewer } from '@/lib/data/viewer';
import { construireBookmarklet, SOURCE_BOOKMARKLET, VERSION_BOOKMARKLET } from '@/lib/crm/bookmarklet';
import { origine } from '@/lib/origin';
import { fr } from '@/messages/fr';
import { BoutonFavori, CopierSource } from './bouton-favori';
import { Illustration } from './illustration';

export const metadata: Metadata = { title: fr.crm.bookmarklet.title, robots: { index: false } };

const B = fr.crm.bookmarklet;

/**
 * Installation du bouton « Envoyer au CRM ».
 *
 * Le lien du favori est fabriqué ICI, à partir de l'origine réelle de la
 * requête : le bouton ne parle qu'à ce site, et il n'y a pas d'adresse à
 * recopier à la main. Le code source est affiché en clair juste en dessous.
 */
export default async function BoutonPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const url = origine();
  const lien = construireBookmarklet(await url, B.notFound);
  const source = SOURCE_BOOKMARKLET.trim();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/admin/prospection/importer" className="-my-2 inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted hover:text-fg">
          <ArrowLeft aria-hidden className="size-4" /> {B.back}
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">{B.title}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{B.lead}</p>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold">{B.installTitle}</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-muted">
          {B.installSteps.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ol>

        <Illustration label={B.drag} />

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <BoutonFavori href={lien} label={B.drag} />
          <p className="text-[12.5px] leading-snug text-subtle">{B.dragHint}</p>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold">{B.useTitle}</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-muted">
          {B.useSteps.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ol>
        <p className="mt-4 flex gap-2 rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-2.5 text-[13px] leading-snug text-warn">
          <Smartphone aria-hidden className="mt-0.5 size-4 shrink-0" /> {B.mobile}
        </p>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck aria-hidden className="size-4 text-muted" /> {B.safety}
        </h2>
        <ul className="mt-3 space-y-1.5 text-[13.5px] leading-relaxed text-muted">
          {B.safetyList.map((e) => (
            <li key={e} className="flex gap-2">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
              {e}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">
            {B.source} <span className="font-normal text-muted">· v{VERSION_BOOKMARKLET}</span>
          </h2>
          <CopierSource source={source} />
        </div>
        <p className="mt-1 flex gap-2 text-[12.5px] leading-snug text-subtle">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {B.sourceHint}
        </p>
        <pre className="mt-3 max-h-80 overflow-auto rounded-xl border border-line bg-fg/4 p-3.5 text-[12px] leading-relaxed">
          <code>{source}</code>
        </pre>
      </Card>
    </div>
  );
}
