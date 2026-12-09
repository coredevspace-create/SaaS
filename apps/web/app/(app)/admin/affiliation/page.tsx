import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { StatTile } from '@/components/ui/stat-tile';
import { getAffiliateSettings, listAffiliates, euros, lienAffilie, pourcent } from '@/lib/data/affiliation';
import { getViewer } from '@/lib/data/viewer';
import { origine } from '@/lib/origin';
import type { AffiliateStatus } from '@/lib/supabase/types';
import { fr } from '@/messages/fr';
import { LigneActions, Reglages } from './panels';

export const metadata: Metadata = { title: fr.adminAffiliate.title, robots: { index: false } };

const AD = fr.adminAffiliate;
const A = fr.affiliate;
const TONS: Record<AffiliateStatus, 'neutral' | 'warn' | 'gain'> = { pending: 'warn', active: 'gain', suspended: 'neutral', rejected: 'neutral' };

/** Pilotage du programme : réglages, affiliés, sommes dues. Admin seulement. */
export default async function AdminAffiliationPage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();

  const [settings, affiliates, base] = await Promise.all([getAffiliateSettings(), listAffiliates(), origine()]);
  const total = affiliates.reduce(
    (n, a) => ({ due: n.due + a.stats.due_cents, paid: n.paid + a.stats.paid_cents, customers: n.customers + a.stats.customers }),
    { due: 0, paid: 0, customers: 0 },
  );
  const enAttente = affiliates.filter((a) => a.status === 'pending').length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{AD.title}</h1>
        <p className="mt-1 text-sm text-muted">{AD.lead}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={AD.stats.affiliates} value={affiliates.length} />
        <StatTile label={AD.stats.pending} value={enAttente} tone={enAttente > 0 ? 'accent' : undefined} />
        <StatTile label={AD.stats.customers} value={total.customers} />
        <StatTile label={AD.stats.due} value={euros(total.due)} tone="gain" hint={`${AD.stats.paid} : ${euros(total.paid)}`} />
      </div>

      <Reglages
        valeurs={{
          rate: Math.round(settings.default_rate * 10000) / 100,
          window: settings.attribution_window_days,
          months: settings.commission_months,
          hold: settings.hold_days,
          minPayout: settings.min_payout_cents / 100,
        }}
      />

      <section>
        <h2 className="mb-3 text-base font-semibold">{AD.list}</h2>
        {affiliates.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised/60 px-4 py-8 text-center text-sm text-muted">{AD.empty}</p>
        ) : (
          <ul className="space-y-3">
            {affiliates.map((a) => (
              <li key={a.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {a.display_name ?? a.tiktok_handle ?? a.code} <Badge tone={TONS[a.status]}>{A.status[a.status]}</Badge>
                      </p>
                      <p className="mt-0.5 text-[12.5px] [overflow-wrap:anywhere] text-muted">
                        {a.tiktok_handle && `@${a.tiktok_handle} · `}
                        {lienAffilie(base, a.code)}
                      </p>
                      <p className="mt-1 text-[12.5px] text-muted">
                        {a.stats.signups} {A.stats.signups.toLowerCase()} · {a.stats.customers} {A.stats.customers.toLowerCase()} ·{' '}
                        {pourcent(a.rate ?? settings.default_rate)} · {AD.stats.due} {euros(a.stats.due_cents)}
                        {a.payout_handle && ` · ${a.payout_handle}`}
                      </p>
                    </div>
                    <LigneActions id={a.id} status={a.status} due={euros(a.stats.due_cents)} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
