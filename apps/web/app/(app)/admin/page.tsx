import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Handshake, Image as ImageIcon, Mic, PiggyBank, UserSquare2, Users } from 'lucide-react';
import { PageHeader } from '@/components/app/page-header';
import { Card } from '@/components/ui/card';
import { adminData } from '@/lib/data/admin';
import { getViewer } from '@/lib/data/viewer';
import { fr } from '@/messages/fr';

export const metadata: Metadata = { title: fr.admin.title, robots: { index: false } };

const A = fr.admin;
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 3 });

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <section>
      <h2 className="mb-3 text-base font-semibold">{caption}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{A.empty}</p>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-[13.5px]">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-[12px] text-muted">
                {head.map((h, i) => (
                  <th key={h} scope="col" className={i > 0 && typeof rows[0]?.[i] === 'number' ? 'px-4 py-2.5 text-right font-medium' : 'px-4 py-2.5 font-medium'}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-line align-top last:border-0">
                  {r.map((c, j) => (
                    <td key={j} className={typeof c === 'number' ? 'px-4 py-2.5 text-right tabular-nums' : 'px-4 py-2.5'}>
                      {typeof c === 'number' ? eur.format(c) : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </section>
  );
}

/**
 * Admin. Le rôle est lu dans `app_metadata` du JWT vérifié (getClaims), que
 * l'utilisateur ne peut pas modifier. Un non-admin reçoit un 404 : la page
 * n'existe pas pour lui.
 */
export default async function AdminPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();
  const data = await adminData();

  return (
    <div className="space-y-10">
      <PageHeader title={A.title} lead={A.lead} className="mb-0" />

      {/* La barre latérale ne porte qu'une entrée « Admin » : c'est d'ici que
          l'on entre dans les sections. Le tableau de bord complet (phase 6)
          remplacera ces raccourcis par de vrais indicateurs. */}
      <ul className="grid gap-3 sm:grid-cols-2">
        {(
          [
            { href: '/admin/prospection', icon: Users, ...A.sections.prospection },
            { href: '/admin/affiliation', icon: Handshake, ...A.sections.affiliation },
            { href: '/admin/voix', icon: Mic, ...A.sections.voix },
            { href: '/admin/catalogue/personnages', icon: UserSquare2, ...A.sections.catalogue },
            { href: '/admin/catalogue/decors', icon: ImageIcon, ...A.sections.decors },
            { href: '/admin/marge', icon: PiggyBank, ...A.sections.marge },
          ] as const
        ).map(({ href, icon: Icon, title, text }) => (
          <li key={href}>
            <Card interactive className="h-full">
              <Link href={href} className="flex items-start gap-3 p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-semibold">
                    {title} <ArrowRight aria-hidden className="size-4 text-muted" />
                  </span>
                  <span className="mt-0.5 block text-[13.5px] leading-relaxed text-muted">{text}</span>
                </span>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
      {!data ? (
        <p role="alert" className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
          {A.noKey}
        </p>
      ) : (
        <>
          <Table
            caption={A.failed}
            head={[A.cols.date, A.cols.project, A.cols.attempt, A.cols.error]}
            rows={data.failed.map((j) => [dt.format(new Date(j.created_at)), j.title, String(j.attempt), j.error ?? '—'])}
          />
          <Table
            caption={A.costs}
            head={[A.cols.date, A.cols.project, A.cols.writing, A.cols.staging, A.cols.voice, A.cols.render, A.cols.total]}
            rows={data.costs.map((c) => [dt.format(new Date(c.date)), c.title, c.writing, c.staging, c.voice, c.render, c.total])}
          />
          <Table
            caption={A.moderation}
            head={[A.cols.date, A.cols.surface, A.cols.verdict, A.cols.categories, A.cols.excerpt]}
            rows={data.moderation.map((m) => [
              dt.format(new Date(m.created_at)),
              A.surfaces[m.surface],
              <span key="v" className={m.verdict === 'refused' ? 'font-semibold text-accent-ink' : 'text-gain'}>
                {A.verdicts[m.verdict]}
              </span>,
              (m.categories ?? []).join(', ') || '—',
              m.excerpt ?? '—',
            ])}
          />
        </>
      )}
    </div>
  );
}
