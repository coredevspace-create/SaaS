'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Clapperboard, Trash2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pills } from '@/components/ui/pills';
import { EmptyState } from './empty-state';
import { IN_PROGRESS } from '@/lib/status';
import { daysLeft, expiresAt, formatDate, isExpiringSoon } from '@/lib/retention/regle';
import { fr, t } from '@/messages/fr';
import type { ProjectCard } from '@/lib/data/projects';
import { StatusBadge } from './status-badge';

type Filter = 'all' | 'progress' | 'ready' | 'draft' | 'failed';
const MATCH: Record<Filter, (c: ProjectCard) => boolean> = {
  all: () => true,
  progress: (c) => IN_PROGRESS.includes(c.status),
  ready: (c) => c.status === 'ready',
  draft: (c) => c.status === 'draft',
  failed: (c) => c.status === 'failed',
};

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

/** Où mène une carte : le rendu en cours, la vidéo prête, ou l'éditeur. */
const hrefOf = (c: ProjectCard) =>
  IN_PROGRESS.includes(c.status) && c.status !== 'scripting'
    ? `/app/projets/${c.id}/rendu`
    : c.status === 'ready' || c.status === 'failed'
      ? `/app/projets/${c.id}/video`
      : `/app/projets/${c.id}`;

/**
 * La ligne de conservation, sous chaque vidéo rendue.
 *
 * Trois états, et pas un de plus : les fichiers sont partis, l'échéance est
 * proche, l'échéance est lointaine. Elle n'apparaît QUE sur une vidéo prête :
 * un brouillon n'a pas de fichier à perdre, et afficher une date de
 * suppression dessus ne ferait qu'inquiéter sans raison.
 */
function Retention({ c }: { c: ProjectCard }) {
  if (c.status !== 'ready') return null;
  if (c.filesExpired) {
    return <p className="mt-0.5 text-[12.5px] font-medium text-subtle">{fr.dashboard.filesGone}</p>;
  }
  const proche = isExpiringSoon(c.createdAt);
  if (proche) {
    const n = daysLeft(c.createdAt);
    return (
      <p className="mt-0.5 text-[12.5px] font-semibold text-warn">
        {n <= 1 ? fr.dashboard.expiringSoonOne : t(fr.dashboard.expiringSoon, { n })}
      </p>
    );
  }
  return (
    <p className="mt-0.5 text-[12.5px] text-subtle">
      {t(fr.dashboard.availableUntil, { date: formatDate(expiresAt(c.createdAt)) })}
    </p>
  );
}

function Card({ c }: { c: ProjectCard }) {
  const running = IN_PROGRESS.includes(c.status);
  return (
    <li>
      <Link href={hrefOf(c)} className="group block">
        <div className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-line bg-surface transition-colors group-hover:border-line-strong">
          {c.thumbnail ? (
            <Image src={c.thumbnail} alt="" fill sizes="(max-width: 640px) 50vw, 220px" className="object-cover" />
          ) : (
            /* « Pas encore d'image » serait faux sur un projet purgé : l'image
               a existé, elle a été supprimée au bout de quatre-vingt-dix jours.
               Deux absences différentes, deux phrases différentes. */
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-[linear-gradient(160deg,rgb(var(--brand-from)/0.10),rgb(var(--brand-to)/0.10))] text-muted">
              {c.filesExpired ? <Trash2 aria-hidden className="size-6" /> : <Clapperboard aria-hidden className="size-6" />}
              <span className="px-2 text-center text-xs">{c.filesExpired ? fr.dashboard.thumbGone : fr.dashboard.noThumb}</span>
            </div>
          )}
          <StatusBadge status={c.status} className="absolute top-2.5 left-2.5 bg-raised/95 backdrop-blur" />
          {running && (
            <div className="absolute inset-x-2.5 bottom-2.5 h-1.5 overflow-hidden rounded-full bg-black/25" aria-hidden>
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(4, c.progress)}%` }} />
            </div>
          )}
        </div>
        <p className="mt-2.5 line-clamp-2 text-[14.5px] leading-snug font-semibold">{c.title}</p>
        <p className="mt-0.5 text-[12.5px] text-muted">
          {dateFmt.format(new Date(c.createdAt))} · {t(fr.dashboard.seconds, { n: c.durationS })}
        </p>
        <Retention c={c} />
      </Link>
    </li>
  );
}

export function ProjectGrid({ projects }: { projects: ProjectCard[] }) {
  const d = fr.dashboard;
  const [filter, setFilter] = useState<Filter>('all');
  const shown = useMemo(() => projects.filter(MATCH[filter]), [projects, filter]);

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={Clapperboard}
        title={d.emptyTitle}
        text={d.emptyText}
        action={
          <Button asChild size="md">
            <Link href="/app/nouvelle">
              <Plus aria-hidden /> {d.create}
            </Link>
          </Button>
        }
      />
    );
  }

  const counts = (f: Filter) => projects.filter(MATCH[f]).length;
  return (
    <>
      <Pills
        label={d.filterLabel}
        size="sm"
        value={filter}
        onChange={setFilter}
        className="max-w-full"
        options={(Object.keys(d.filters) as Filter[]).map((f) => ({ value: f, label: d.filters[f], hint: String(counts(f)) }))}
      />
      {shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line-strong/60 px-6 py-12 text-center">
          <p className="text-sm text-muted">{d.emptyFilter}</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => setFilter('all')}>
            {d.filters.all}
          </Button>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((c) => (
            <Card key={c.id} c={c} />
          ))}
        </ul>
      )}
    </>
  );
}
