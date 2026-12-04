import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { euros, pourcent } from '@/lib/data/affiliation';
import type { CommissionRow, CommissionStatus, ReferralRow } from '@/lib/supabase/types';
import { fr, t } from '@/messages/fr';

const A = fr.affiliate;
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });

const TONS: Record<CommissionStatus, 'neutral' | 'warn' | 'teal' | 'gain'> = {
  pending: 'warn',
  approved: 'teal',
  paid: 'gain',
  cancelled: 'neutral',
};

/**
 * Historique des commissions.
 *
 * Les filleuls sont anonymes : un affilié n'a pas à connaître l'identité des
 * gens qu'il a amenés. Il voit un numéro, un montant et un statut — assez
 * pour vérifier ce qu'on lui doit, rien de plus.
 */
export function CommissionTable({ rows, referrals }: { rows: CommissionRow[]; referrals: ReferralRow[] }) {
  if (rows.length === 0) return <p className="rounded-2xl border border-line bg-raised/60 px-4 py-8 text-center text-sm text-muted">{A.noCommissions}</p>;

  // Numérotation stable : l'ordre d'arrivée des filleuls, pas celui du tableau.
  const numero = new Map([...referrals].sort((a, b) => a.signed_up_at.localeCompare(b.signed_up_at)).map((r, i) => [r.id, i + 1]));

  const ligne = (c: CommissionRow) => ({
    date: dt.format(new Date(c.created_at)),
    client: t(A.anonymous, { n: numero.get(c.referral_id) ?? '?' }),
  });

  return (
    <>
      {/* Téléphone : la commission d'abord. Dans un tableau qui défile, la
          colonne la plus importante est justement celle qui sort de l'écran. */}
      <ul className="space-y-2.5 md:hidden">
        {rows.map((c) => (
          <li key={c.id}>
            <Card className="flex items-start justify-between gap-3 p-3.5">
              <div className="min-w-0">
                <p className="text-lg font-bold tracking-tight tabular-nums">{euros(c.amount_cents)}</p>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  {ligne(c).client} · {euros(c.base_cents)} × {pourcent(c.rate)}
                </p>
                <p className="text-[12.5px] text-subtle">{ligne(c).date}</p>
              </div>
              <Badge tone={TONS[c.status]}>{A.commissionStatuses[c.status]}</Badge>
            </Card>
          </li>
        ))}
      </ul>

    <Card className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[32rem] text-[13.5px]">
        <caption className="sr-only">{A.commissions}</caption>
        <thead>
          <tr className="border-b border-line text-left text-[12px] text-muted">
            <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.date}</th>
            <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.customer}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{A.cols.base}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{A.cols.rate}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{A.cols.amount}</th>
            <th scope="col" className="px-4 py-2.5 font-medium">{A.cols.status}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-0">
              <td className="px-4 py-2.5 whitespace-nowrap text-muted">{dt.format(new Date(c.created_at))}</td>
              <td className="px-4 py-2.5">{t(A.anonymous, { n: numero.get(c.referral_id) ?? '?' })}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-muted">{euros(c.base_cents)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-muted">{pourcent(c.rate)}</td>
              <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{euros(c.amount_cents)}</td>
              <td className="px-4 py-2.5">
                <Badge tone={TONS[c.status]}>{A.commissionStatuses[c.status]}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
    </>
  );
}
