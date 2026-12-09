import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getAffiliateDashboard, euros } from '@/lib/data/affiliation';
import { getViewer } from '@/lib/data/viewer';
import { fr, t } from '@/messages/fr';
import { CommissionTable } from './table';

export const metadata: Metadata = { title: fr.affiliate.commissions };

const A = fr.affiliate;
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });

/** Historique complet : inscriptions apportées, commissions, versements. */
export default async function CommissionsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/connexion?next=/app/affiliation/commissions');
  const dash = await getAffiliateDashboard();
  if (!dash) notFound();
  const { commissions, referrals, payouts } = dash;

  const numero = new Map([...referrals].sort((a, b) => a.signed_up_at.localeCompare(b.signed_up_at)).map((r, i) => [r.id, i + 1]));

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <Link href="/app/affiliation" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg">
          <ArrowLeft aria-hidden className="size-4" /> {A.title}
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">{A.commissions}</h1>
        <p className="mt-1 text-sm text-muted">{A.commissionsLead}</p>
      </div>

      <CommissionTable rows={commissions} referrals={referrals} />

      <section>
        <h2 className="mb-3 text-base font-semibold">{A.referrals}</h2>
        {referrals.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised/60 px-4 py-8 text-center text-sm text-muted">{A.noReferrals}</p>
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-[13.5px] sm:min-w-[26rem]">
              <caption className="sr-only">{A.referrals}</caption>
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-muted">
                  <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.customer}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.signup}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.status}</th>
                </tr>
              </thead>
              <tbody>
                {[...referrals]
                  .sort((a, b) => b.signed_up_at.localeCompare(a.signed_up_at))
                  .map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-2.5">{t(A.anonymous, { n: numero.get(r.id) ?? '?' })}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-muted">{dt.format(new Date(r.signed_up_at))}</td>
                      <td className="px-4 py-2.5">
                        {r.converted_at ? <Badge tone="gain">{A.stats.customers}</Badge> : <Badge>{A.stats.signups}</Badge>}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">{A.payouts}</h2>
        {payouts.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised/60 px-4 py-8 text-center text-sm text-muted">{A.noPayouts}</p>
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-[13.5px] sm:min-w-[26rem]">
              <caption className="sr-only">{A.payouts}</caption>
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-muted">
                  <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.date}</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">{A.cols.amount}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.method}</th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">{A.cols.reference}</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted">{dt.format(new Date(p.paid_at ?? p.created_at))}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{euros(p.amount_cents)}</td>
                    <td className="px-4 py-2.5">{p.method ?? '—'}</td>
                    <td className="hidden px-4 py-2.5 text-muted sm:table-cell">{p.reference ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
    </div>
  );
}
