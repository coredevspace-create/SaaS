'use client';

import { useState } from 'react';
import { ExternalLink, Package } from 'lucide-react';
import { PlanCard } from '@/components/marketing/pricing';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Pills } from '@/components/ui/pills';
import { PACK, PLANS, formatEuros, type PlanId } from '@/lib/pricing';
import { fr, t } from '@/messages/fr';

const B = fr.billing;
type Period = 'mensuel' | 'annuel';

/** Appelle une route Stripe et redirige ; sinon affiche l'erreur telle quelle (501 tant que Stripe n'est pas branché). */
async function go(url: string, body: object, setError: (s: string | null) => void) {
  setError(null);
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return setError(t(B.payError, { reason: fr.app.errorText }));
  const json = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  if (res.ok && json.url) window.location.assign(json.url);
  else setError(t(B.payError, { reason: json.message ?? `HTTP ${res.status}` }));
}

export function PortalButton({ canPay }: { canPay: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <Button
        variant="secondary"
        size="md"
        disabled={busy || !canPay}
        onClick={async () => {
          setBusy(true);
          await go('/api/stripe/portal', {}, setError);
          setBusy(false);
        }}
      >
        <ExternalLink aria-hidden /> {B.portal}
      </Button>
      <p className="mt-2 text-[12.5px] text-muted">{B.portalHint}</p>
      {error && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-accent-ink">
          {error}
        </p>
      )}
    </div>
  );
}

export function PlanPicker({ current, canPay, highlight }: { current: PlanId; canPay: boolean; highlight?: string }) {
  const [period, setPeriod] = useState<Period>('mensuel');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const paid = PLANS.filter((p) => p.id !== 'free');

  const buy = async (key: string, body: object) => {
    setBusy(key);
    await go('/api/stripe/checkout', body, setError);
    setBusy(null);
  };

  return (
    <section aria-labelledby="change-title" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="change-title" className="h3">
          {B.change}
        </h2>
        <Pills
          label="Période de facturation"
          size="sm"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'mensuel', label: fr.pricing.monthly },
            { value: 'annuel', label: fr.pricing.annual, hint: fr.pricing.annualHint },
          ]}
        />
      </div>
      {!canPay && (
        <p role="note" className="rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {B.minor}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
          {error}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {paid.map((plan) => {
          const isCurrent = plan.id === current;
          return (
            <div key={plan.id} className={highlight === plan.id ? 'rounded-2xl ring-2 ring-teal/40' : undefined}>
              <PlanCard
                plan={plan}
                period={period}
                cta={
                  <Button
                    variant={plan.recommended && !isCurrent ? 'primary' : 'secondary'}
                    size="md"
                    className="w-full"
                    disabled={isCurrent || !canPay || busy !== null}
                    onClick={() => buy(plan.id, { kind: 'subscription', plan: plan.id, period })}
                  >
                    {isCurrent ? B.currentPlan : t(B.choose, { plan: plan.name })}
                  </Button>
                }
              />
            </div>
          );
        })}
      </div>
      <Card className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
          <Package aria-hidden className="size-5" />
        </span>
        <p className="flex-1 text-sm text-muted">{t(fr.pricing.packText, { n: PACK.credits, m: PACK.validityMonths, v: PACK.videos60 })}</p>
        <Button variant="secondary" size="md" disabled={!canPay || busy !== null} onClick={() => buy('pack', { kind: 'pack' })}>
          {t(B.pack, { price: formatEuros(PACK.price) })}
        </Button>
      </Card>
    </section>
  );
}
