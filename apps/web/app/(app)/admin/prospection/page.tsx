import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { StatTile } from '@/components/ui/stat-tile';
import { Avatar, Score, StatusBadge } from '@/components/crm/bits';
import { compact } from '@/lib/crm/format';
import { listProspects, type ProspectFilters, type ProspectSort } from '@/lib/data/crm';
import { getViewer } from '@/lib/data/viewer';
import { fournisseursActifs } from '@/lib/crm/tiktok';
import type { ProspectRow, ProspectStatus } from '@/lib/supabase/types';
import { fr, t } from '@/messages/fr';
import { AddProspect } from './add-prospect';
import { ImportLink } from './import-link';
import { Filters } from './filters';
import { StatusSelect } from './status-select';

export const metadata: Metadata = { title: fr.crm.title, robots: { index: false } };

const C = fr.crm;
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const STATUTS = new Set<string>(['a_qualifier', 'nouveau', 'a_contacter', 'contacte', 'en_attente', 'interesse', 'accepte', 'refuse', 'sans_reponse']);

/**
 * CRM de prospection. Réservé à l'administrateur : un non-admin reçoit un
 * 404, la page n'existe pas pour lui. Le contrôle est refait en base (RLS
 * is_admin()) et dans chaque action serveur — masquer un lien ne protège rien.
 */
export default async function ProspectionPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; statut?: string; niche?: string; tri?: string; archives?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const sp = await searchParams;
  const filtres: ProspectFilters = {
    q: sp.q,
    status: sp.statut && STATUTS.has(sp.statut) ? (sp.statut as ProspectStatus) : 'tous',
    niche: sp.niche,
    sort: (['score', 'followers'].includes(sp.tri ?? '') ? sp.tri : 'recent') as ProspectSort,
    archived: sp.archives === '1',
  };
  const { rows, counts, niches } = await listProspects(filtres);
  const filtreActif = Boolean(sp.q || sp.niche || (sp.statut && sp.statut !== 'tous'));

  /** Le lien d'un filtre rapide : on garde la recherche et la niche en cours. */
  const lien = (statut: ProspectStatus | null) => {
    const p = new URLSearchParams();
    if (sp.q) p.set('q', sp.q);
    if (sp.niche) p.set('niche', sp.niche);
    if (sp.tri) p.set('tri', sp.tri);
    if (statut) p.set('statut', statut);
    return `/admin/prospection${p.toString() ? `?${p}` : ''}`;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{C.title}</h1>
          <p className="mt-1 text-sm text-muted">{C.lead}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ImportLink />
          <AddProspect providers={fournisseursActifs()} />
        </div>
      </div>

      {/* Les compteurs SONT les filtres rapides : taper « Intéressés » filtre
          la liste. Trois colonnes et des tuiles resserrées sur téléphone,
          sinon sept tuiles repoussent la liste hors de l'écran. */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-8">
        <StatTile dense label={C.stats.total} value={counts.total} href={lien(null)} active={!sp.statut || sp.statut === 'tous'} />
        <StatTile dense label={C.stats.a_qualifier} value={counts.a_qualifier} href={lien('a_qualifier')} active={sp.statut === 'a_qualifier'} />
        <StatTile dense label={C.stats.a_contacter} value={counts.a_contacter} href={lien('a_contacter')} active={sp.statut === 'a_contacter'} />
        <StatTile dense label={C.stats.contacte} value={counts.contacte} href={lien('contacte')} active={sp.statut === 'contacte'} />
        <StatTile dense label={C.stats.interesse} value={counts.interesse} tone="accent" href={lien('interesse')} active={sp.statut === 'interesse'} />
        <StatTile dense label={C.stats.accepte} value={counts.accepte} tone="gain" href={lien('accepte')} active={sp.statut === 'accepte'} />
        <StatTile dense label={C.stats.refuse} value={counts.refuse} href={lien('refuse')} active={sp.statut === 'refuse'} />
        <StatTile dense label={C.stats.sans_reponse} value={counts.sans_reponse} href={lien('sans_reponse')} active={sp.statut === 'sans_reponse'} />
      </div>

      <Filters niches={niches} archived={filtres.archived ?? false} />

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-raised/60 px-4 py-10 text-center text-sm text-muted">
          {filtreActif || filtres.archived ? C.emptyFilter : C.empty}
        </p>
      ) : (
        <>
          <p className="text-[12.5px] text-muted">{t(rows.length === 1 ? C.rowsOne : C.rows, { n: rows.length })}</p>
          {/* Téléphone : une carte par créateur. Un tableau de 8 colonnes ne
              se lit pas à 390 px, et un défilement horizontal cache le statut. */}
          <ul className="space-y-2.5 md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <CarteMobile p={p} />
              </li>
            ))}
          </ul>
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[56rem] text-[13.5px]">
              <caption className="sr-only">{C.title}</caption>
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-muted">
                  <th scope="col" className="px-4 py-2.5 font-medium">{C.fields.handle}</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">{C.fields.followers}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{C.fields.niche}</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">{C.fields.score}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{C.fields.contact}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{C.fields.status}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{C.fields.added}</th>
                  <th scope="col" className="px-4 py-2.5"><span className="sr-only">{C.open}</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0 hover:bg-fg/[0.025]">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={p.avatar_url} name={p.display_name ?? p.tiktok_handle} size={32} />
                        <div className="min-w-0">
                          <Link href={`/admin/prospection/${p.id}`} className="block truncate font-semibold hover:underline">
                            @{p.tiktok_handle}
                          </Link>
                          {p.display_name && <span className="block truncate text-[12px] text-muted">{p.display_name}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{compact(p.followers)}</td>
                    <td className="px-4 py-2.5">{p.niche ?? <span className="text-muted">—</span>}</td>
                    <td className="px-4 py-2.5 text-right"><Score value={p.fit_score} /></td>
                    <td className="px-4 py-2.5"><Contacts p={p} /></td>
                    <td className="px-4 py-2.5"><StatusSelect id={p.id} status={p.status} /></td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted">{dt.format(new Date(p.created_at))}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        href={`/admin/prospection/${p.id}`}
                        aria-label={`${C.open} — @${p.tiktok_handle}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-fg/5 hover:text-fg"
                      >
                        <ChevronRight aria-hidden className="size-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}

function CarteMobile({ p }: { p: ProspectRow }) {
  return (
    <Card className="p-3.5">
      <div className="flex items-start gap-3">
        <Avatar src={p.avatar_url} name={p.display_name ?? p.tiktok_handle} size={40} />
        <div className="min-w-0 flex-1">
          <Link href={`/admin/prospection/${p.id}`} className="block truncate font-semibold">
            @{p.tiktok_handle}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
            <span className="tabular-nums">{compact(p.followers)} abonnés</span>
            {p.niche && <span>· {p.niche}</span>}
            <span className="inline-flex items-center gap-1">
              · <Score value={p.fit_score} />
            </span>
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <StatusBadge status={p.status} />
            <Contacts p={p} />
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Les moyens de contact dont on dispose, sans inventer ceux qu'on n'a pas. */
function Contacts({ p }: { p: ProspectRow }) {
  const liens = [
    { href: p.tiktok_url ?? `https://www.tiktok.com/@${p.tiktok_handle}`, label: 'TikTok' },
    p.instagram ? { href: `https://www.instagram.com/${p.instagram}`, label: 'Instagram' } : null,
    p.email ? { href: `mailto:${p.email}`, label: 'Email' } : null,
  ].filter(Boolean) as { href: string; label: string }[];
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {liens.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-0.5 text-[11.5px] font-medium text-muted hover:border-line-strong hover:text-fg"
        >
          {l.label}
          <ExternalLink aria-hidden className="size-3" />
        </a>
      ))}
    </span>
  );
}
