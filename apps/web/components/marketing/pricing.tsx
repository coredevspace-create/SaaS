'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Pills } from '@/components/ui/pills';
import { PLANS, annualPerMonth, annualPrice, formatCredits, formatEuros, type Plan } from '@/lib/pricing';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';

type Period = 'mensuel' | 'annuel';

export function PlanCard({ plan, period, cta }: { plan: Plan; period: Period; cta: React.ReactNode }) {
  const p = fr.pricing;
  const annual = period === 'annuel' && plan.monthly > 0;
  const price = annual ? annualPrice(plan) : plan.monthly;
  return (
    <Card
      className={cn(
        'relative flex h-full flex-col p-6',
        plan.recommended && 'border-accent/50 ring-1 ring-accent/25',
      )}
    >
      {plan.recommended && (
        <Badge tone="accent" label className="absolute -top-2.5 left-1/2 -translate-x-1/2">
          {p.recommended}
        </Badge>
      )}
      <h3 className="h3">{plan.name}</h3>
      <p className="mt-1 text-[13px] text-muted">{plan.tagline}</p>
      <p className="mt-5 flex items-baseline gap-1.5">
        <span className="text-4xl font-bold tracking-tight">{formatEuros(price)}</span>
        <span className="text-sm text-muted">{annual ? p.period.year : p.period.month}</span>
      </p>
      <p className="mt-1 h-5 text-[13px] text-teal">
        {annual ? t(p.perMonth, { x: formatEuros(annualPerMonth(plan)) }) : ''}
      </p>
      <p className="mt-4 text-sm font-semibold">{t(p.credits, { n: formatCredits(plan.credits) })}</p>
      <p className="text-[13px] text-muted">{t(p.videos, { n: plan.videos60 })}</p>
      <ul className="mt-5 mb-6 space-y-2.5 text-sm">
        {plan.features.map((f) => (
          <li key={f.label} className="flex items-start gap-2">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-gain" strokeWidth={2.5} />
            <span>
              {f.label}
              {f.soon && <span className="ml-1.5 text-xs font-semibold text-teal">({p.soon})</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-auto">{cta}</div>
    </Card>
  );
}

export function Pricing() {
  const p = fr.pricing;
  const [period, setPeriod] = useState<Period>('mensuel');
  return (
    <>
      <div className="mt-10 flex justify-center">
        <Pills
          label="Période de facturation"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'mensuel', label: p.monthly },
            { value: 'annuel', label: p.annual, hint: p.annualHint },
          ]}
        />
      </div>

      <div className="mx-auto mt-12 grid max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            period={period}
            cta={
              <Button asChild variant={plan.recommended ? 'primary' : 'secondary'} size="md" className="w-full">
                <Link href={`/connexion?next=/app/abonnement?offre=${plan.id}`}>{t(p.cta, { plan: plan.name })}</Link>
              </Button>
            }
          />
        ))}
      </div>


      <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-subtle">{p.footnote}</p>
    </>
  );
}
