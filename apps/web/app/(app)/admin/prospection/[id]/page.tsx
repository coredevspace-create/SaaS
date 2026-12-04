import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, Link2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { StatTile } from '@/components/ui/stat-tile';
import { Avatar, CopyInline, Score, Valeur } from '@/components/crm/bits';
import { compact } from '@/lib/crm/format';
import { getProspect } from '@/lib/data/crm';
import { getViewer } from '@/lib/data/viewer';
import { notationConfiguree } from '@/lib/crm/score';
import type { ProspectEventRow } from '@/lib/supabase/types';
import { fr } from '@/messages/fr';
import { StatusSelect } from '../status-select';
import { Actions, Journal } from './detail-actions';

export const metadata: Metadata = { title: fr.crm.title, robots: { index: false } };

const C = fr.crm;
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dtl = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const nb = new Intl.NumberFormat('fr-FR');

export default async function ProspectPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const { id } = await params;
  const data = await getProspect(id);
  if (!data) notFound();
  const { prospect: p, events } = data;
  const liens = (p.links as { label: string; url: string }[] | null) ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* py-2 -my-2 : la zone tapable fait 36 px de haut sans décaler la mise
          en page. Un lien de 20 px se rate au pouce. */}
      <Link href="/admin/prospection" className="-my-2 inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted hover:text-fg">
        <ArrowLeft aria-hidden className="size-4" /> {C.backToList}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar src={p.avatar_url} name={p.display_name ?? p.tiktok_handle} size={64} />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">@{p.tiktok_handle}</h1>
            <p className="mt-0.5 text-sm text-muted">
              <Valeur>{p.display_name}</Valeur>
              {p.archived && (
                <>
                  {' · '}
                  <Badge>{C.stats.archived}</Badge>
                </>
              )}
            </p>
          </div>
        </div>
        <StatusSelect id={p.id} status={p.status} label={C.changeStatus} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={C.fields.followers} value={compact(p.followers)} hint={p.followers === null ? C.unavailable : nb.format(p.followers)} />
        <StatTile label={C.fields.videos} value={compact(p.videos)} />
        <StatTile label={C.fields.likes} value={compact(p.likes)} />
        <StatTile label={C.fields.score} value={<Score value={p.fit_score} />} hint={p.niche ?? undefined} tone={p.fit_score !== null && p.fit_score >= 75 ? 'gain' : undefined} />
      </div>

      {(p.content_summary || p.score_reason) && (
        <Card className="space-y-3 p-5">
          {p.content_summary && (
            <div>
              <h2 className="text-sm font-semibold">{C.fields.summary}</h2>
              <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{p.content_summary}</p>
            </div>
          )}
          {p.score_reason && (
            <div>
              <h2 className="text-sm font-semibold">{C.fields.reason}</h2>
              <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{p.score_reason}</p>
            </div>
          )}
          {p.score_model && (
            <p className="text-[12px] text-subtle">
              {p.score_model}
              {p.scored_at && ` · ${dt.format(new Date(p.scored_at))}`}
            </p>
          )}
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">{C.fields.bio}</h2>
            <p className="mt-1.5 text-[14.5px] leading-relaxed whitespace-pre-line text-muted">
              <Valeur>{p.bio}</Valeur>
            </p>
            {liens.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {liens.map((l) => (
                  <li key={l.url}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noreferrer noopener nofollow"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[12.5px] text-muted hover:border-line-strong hover:text-fg"
                    >
                      <Link2 aria-hidden className="size-3.5" /> {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Actions
            id={p.id}
            archived={p.archived}
            accepted={Boolean(p.affiliate_id)}
            email={p.email}
            scoreOn={notationConfiguree()}
            fiche={{
              displayName: p.display_name,
              email: p.email,
              instagram: p.instagram,
              niche: p.niche,
              summary: p.content_summary,
              followers: p.followers,
              videos: p.videos,
              likes: p.likes,
              notes: p.notes,
            }}
          />

          <section>
            <h2 className="mb-3 text-base font-semibold">{C.history}</h2>
            <Journal events={events as ProspectEventRow[]} />
          </section>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">{C.fields.contact}</h2>
            <dl className="mt-3 space-y-3 text-[13.5px]">
              <Ligne terme="TikTok">
                <a href={p.tiktok_url ?? `https://www.tiktok.com/@${p.tiktok_handle}`} target="_blank" rel="noreferrer noopener" className="-my-2 inline-flex items-center gap-1 py-2 font-medium hover:underline">
                  {C.openTiktok} <ExternalLink aria-hidden className="size-3.5" />
                </a>
              </Ligne>
              <Ligne terme={C.fields.instagram}>
                {p.instagram ? (
                  <a href={`https://www.instagram.com/${p.instagram}`} target="_blank" rel="noreferrer noopener" className="-my-2 inline-flex items-center gap-1 py-2 font-medium hover:underline">
                    @{p.instagram} <ExternalLink aria-hidden className="size-3.5" />
                  </a>
                ) : (
                  <Valeur>{null}</Valeur>
                )}
              </Ligne>
              <Ligne terme={C.fields.email}>
                {p.email ? (
                  <span className="flex flex-wrap items-center gap-1">
                    <a href={`mailto:${p.email}`} className="-my-2 inline-block py-2 font-medium break-all hover:underline">
                      {p.email}
                    </a>
                    <CopyInline text={p.email} label={`${C.copyEmail} — ${p.email}`} />
                  </span>
                ) : (
                  <Valeur>{null}</Valeur>
                )}
              </Ligne>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">{C.title}</h2>
            <dl className="mt-3 space-y-3 text-[13.5px]">
              <Ligne terme={C.fields.added}>{dt.format(new Date(p.created_at))}</Ligne>
              <Ligne terme={C.fields.firstContact}>
                <Valeur>{p.first_contact_at && dt.format(new Date(p.first_contact_at))}</Valeur>
              </Ligne>
              <Ligne terme={C.fields.lastContact}>
                <Valeur>{p.last_contact_at && dt.format(new Date(p.last_contact_at))}</Valeur>
              </Ligne>
              <Ligne terme={C.fields.contact}>
                <Valeur>{p.contact_channel && C.channels[p.contact_channel]}</Valeur>
              </Ligne>
              <Ligne terme={C.fields.source}>
                <span className="text-muted">
                  {p.data_source === 'manuel' ? C.sourceManual : p.data_source ?? C.sourceManual}
                  {p.fetched_at && ` · ${dtl.format(new Date(p.fetched_at))}`}
                </span>
              </Ligne>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}

const Ligne = ({ terme, children }: { terme: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-[12px] font-medium text-muted">{terme}</dt>
    <dd className="mt-0.5">{children}</dd>
  </div>
);
