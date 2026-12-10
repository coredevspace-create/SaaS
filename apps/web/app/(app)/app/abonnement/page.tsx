import type { Metadata } from 'next';
import { Coins, Infinity as InfinityIcon, Receipt } from 'lucide-react';
import { EmptyState } from '@/components/app/empty-state';
import { PageHeader } from '@/components/app/page-header';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getSubscription, listLedger } from '@/lib/data/ledger';
import { getViewer } from '@/lib/data/viewer';
import { PAY_AGE, ageOn } from '@/lib/age';
import { LOW_CREDITS, formatCredits, planById, videos60For } from '@/lib/pricing';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { PlanPicker, PortalButton } from './billing-actions';

export const metadata: Metadata = { title: fr.billing.title };

const B = fr.billing;
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default async function AbonnementPage({ searchParams }: { searchParams: Promise<{ offre?: string }> }) {
  const { offre } = await searchParams;
  const [viewer, sub, ledger] = await Promise.all([getViewer(), getSubscription(), listLedger(50)]);
  if (!viewer) return null;
  const plan = planById(viewer.plan);
  const canPay = Boolean(viewer.birthDate && ageOn(viewer.birthDate) >= PAY_AGE);
  const status = (sub?.status ?? 'none') as keyof typeof B.status;

  return (
    <div className="space-y-10">
      <PageHeader title={B.title} lead={B.lead} className="mb-0" />

      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <p className="text-[13px] font-medium text-muted">{B.current}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            {/* `plan` est nul pour un compte sans abonnement : « free » n'est
                plus une offre vendue, elle n'a donc pas de carte. On le dit,
                au lieu de faire passer Starter pour l'offre en cours. */}
            <p className="text-2xl font-bold tracking-tight">{plan?.name ?? B.noPlan}</p>
            <Badge tone={status === 'active' ? 'gain' : status === 'past_due' ? 'warn' : 'neutral'}>{B.status[status] ?? sub?.status}</Badge>
          </div>
          {sub?.current_period_end && <p className="mt-1 text-sm text-muted">{t(B.renews, { date: dateFmt.format(new Date(sub.current_period_end)) })}</p>}
          <div className="mt-5">
            <PortalButton canPay={canPay} />
          </div>
        </Card>
        <Card className="p-6">
          <p className="text-[13px] font-medium text-muted">{B.balance}</p>
          <p
            className={cn(
              'mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight',
              !viewer.isAdmin && viewer.balance < LOW_CREDITS && 'text-warn',
            )}
          >
            {viewer.isAdmin ? (
              <>
                <InfinityIcon aria-hidden className="size-6" /> {B.creditsUnlimited}
              </>
            ) : (
              <>
                <Coins aria-hidden className="size-6" />{' '}
                {t(B.credits, { n: formatCredits(viewer.balance) })}
              </>
            )}
          </p>
          {/* L'équivalent concret : ce qu'il reste à faire avec ce solde. */}
          {!viewer.isAdmin && (
            <p className="mt-0.5 text-sm font-medium text-muted">
              {t(B.creditsEquiv, { v: videos60For(viewer.balance) })}
            </p>
          )}
          <p className="mt-1 text-sm text-muted">{viewer.isAdmin ? B.creditsUnlimitedNote : fr.pricing.lead}</p>
        </Card>
      </div>

      <PlanPicker current={plan?.id ?? null} canPay={canPay} highlight={offre} />

      <section aria-labelledby="history-title">
        <h2 id="history-title" className="mb-4 text-base font-semibold">
          {B.history}
        </h2>
        {ledger.length === 0 ? (
          <EmptyState icon={Receipt} title={B.historyEmptyTitle} text={B.historyEmpty} className="py-10" />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[12.5px] text-muted">
                  <th scope="col" className="px-5 py-3 font-medium">{B.cols.date}</th>
                  <th scope="col" className="px-5 py-3 font-medium">{B.cols.what}</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">{B.cols.delta}</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 whitespace-nowrap text-muted">{shortFmt.format(new Date(l.created_at))}</td>
                    <td className="px-5 py-3">{B.reasons[l.reason]}</td>
                    <td className={cn('px-5 py-3 text-right font-semibold tabular-nums', l.delta > 0 ? 'text-gain' : 'text-fg')}>
                      {l.delta > 0 ? `+${formatCredits(l.delta)}` : `−${formatCredits(Math.abs(l.delta))}`}
                    </td>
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
