import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Info } from 'lucide-react';
import { PageHeader } from '@/components/app/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatTile } from '@/components/ui/stat-tile';
import { getAffiliateDashboard, getAffiliateSettings, euros, lienAffilie, pourcent } from '@/lib/data/affiliation';
import { getViewer } from '@/lib/data/viewer';
import { origine } from '@/lib/origin';
import { stripeConfig } from '@/lib/stripe';
import { fr, t } from '@/messages/fr';
import { JoinForm } from './join-form';
import { ShareLink } from './share-link';
import { CommissionTable } from './commissions/table';

export const metadata: Metadata = { title: fr.affiliate.title };

const A = fr.affiliate;

/** Les règles du programme, construites à partir des réglages réels en base. */
export function reglesDu(s: { attribution_window_days: number; hold_days: number; min_payout_cents: number; commission_months: number }) {
  return A.rulesList.map((r) =>
    t(r, { window: s.attribution_window_days, hold: s.hold_days, min: euros(s.min_payout_cents), months: s.commission_months }),
  );
}

export default async function AffiliationPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/connexion?next=/app/affiliation');

  const [dash, settings] = await Promise.all([getAffiliateDashboard(), getAffiliateSettings()]);
  const regles = reglesDu(settings);

  if (!dash) {
    return (
      <div className="mx-auto max-w-2xl">
        <JoinForm defaultEmail={viewer.email} rules={regles} rate={pourcent(settings.default_rate)} months={settings.commission_months} />
      </div>
    );
  }

  const { affiliate, stats, commissions, referrals } = dash;

  if (affiliate.status !== 'active') {
    const titre = affiliate.status === 'pending' ? A.pendingTitle : affiliate.status === 'rejected' ? A.rejectedTitle : A.suspendedTitle;
    return (
      <div className="mx-auto max-w-2xl">
        <Card className="p-6 sm:p-8">
          <Badge tone={affiliate.status === 'pending' ? 'warn' : 'neutral'}>{A.status[affiliate.status]}</Badge>
          <h1 className="mt-3 text-xl font-bold tracking-tight">{titre}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {affiliate.status === 'pending' ? A.pendingLead : (affiliate.rejected_reason ?? A.contactUs)}
          </p>
          <ul className="mt-5 space-y-1.5 text-[13.5px] leading-relaxed text-muted">
            {regles.map((r) => (
              <li key={r} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
                {r}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  const lien = lienAffilie(await origine(), affiliate.code);
  const taux = affiliate.rate ?? settings.default_rate;

  return (
    <div className="space-y-6">
      {/* Le statut n'est pas une action : il reste dans le sous-titre, visible
          aussi sur téléphone, là où l'emplacement « action » est masqué. */}
      <PageHeader
        title={A.title}
        lead={
          <span className="flex flex-wrap items-center gap-2">
            {t(A.rate, { rate: pourcent(taux) })}
            <Badge tone="gain">{A.status.active}</Badge>
          </span>
        }
        className="mb-0"
      />

      <ShareLink link={lien} code={affiliate.code} />

      {/* Tant que le paiement par carte n'est pas ouvert, aucune commission ne
          peut tomber : on le dit, plutôt que de laisser croire à un bug. */}
      {!stripeConfig() && (
        <p className="flex gap-2 rounded-xl border border-line bg-fg/4 px-3.5 py-2.5 text-[13px] leading-snug text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" /> {A.stripeSoon}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={A.stats.clicks} value={stats.clicks} hint={A.statsHint.clicks} />
        <StatTile label={A.stats.signups} value={stats.signups} hint={A.statsHint.signups} />
        <StatTile label={A.stats.customers} value={stats.customers} hint={A.statsHint.customers} tone="accent" />
        <StatTile label={A.stats.total} value={euros(stats.total_cents)} tone="gain" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label={A.stats.pending} value={euros(stats.pending_cents)} hint={t(A.statsHint.pending, { days: settings.hold_days })} />
        <StatTile label={A.stats.approved} value={euros(stats.approved_cents)} hint={t(A.statsHint.approved, { min: euros(settings.min_payout_cents) })} />
        <StatTile label={A.stats.paid} value={euros(stats.paid_cents)} />
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">{A.commissions}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{A.commissionsLead}</p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/app/affiliation/commissions">
              {A.seeAll} <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
        <CommissionTable rows={commissions.slice(0, 5)} referrals={referrals} />
      </section>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">{A.rules}</h2>
        <ul className="mt-3 space-y-1.5 text-[13.5px] leading-relaxed text-muted">
          {regles.map((r) => (
            <li key={r} className="flex gap-2">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
              {r}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
