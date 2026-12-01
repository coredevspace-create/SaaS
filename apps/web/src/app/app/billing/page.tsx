import { Coins, ExternalLink, Check } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Card, Pill } from '@/components/ui';
import { CREDITS } from '@/lib/fixtures';

// FIXTURE
const HISTORY = [
  { d: '29 nov.', l: 'Rendu · Le mensonge de Mathis', v: -2 },
  { d: '28 nov.', l: 'Rendu · Le dernier jour de cours', v: -3 },
  { d: '26 nov.', l: 'Échec de rendu · crédits rendus', v: +2 },
  { d: '25 nov.', l: 'Abonnement Créateur · recharge mensuelle', v: +60 },
];

export default function Billing() {
  const used = CREDITS.monthly - CREDITS.balance;
  const pct = Math.round((used / CREDITS.monthly) * 100);

  return (
    <AppShell cta={false}>
      <h1 className="text-[28px] font-bold tracking-[-0.02em]">Abonnement</h1>
      <p className="mt-1 text-[14.5px] text-[var(--fg-soft)]">Ton offre, tes crédits et tes factures.</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Pill tone="accent">Offre {CREDITS.plan}</Pill>
              <p className="mt-2.5 flex items-baseline gap-1">
                <span className="text-[34px] font-extrabold tracking-[-0.03em]">39</span>
                <span className="text-[15px] font-semibold text-[var(--fg-soft)]">€/mois</span>
              </p>
            </div>
            <Button variant="outline">Gérer chez Stripe <ExternalLink size={14} /></Button>
          </div>

          <div className="mt-6">
            <div className="flex items-end justify-between text-[13.5px]">
              <span className="font-semibold">{CREDITS.balance} crédits restants</span>
              <span className="text-[var(--fg-soft)]">{used} / {CREDITS.monthly} utilisés</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-black/[0.07]">
              <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-[12.5px] text-[var(--fg-soft)]">
              Rechargés le 25 de chaque mois. Les crédits non utilisés sont reportés un mois.
            </p>
          </div>

          <h2 className="mt-8 text-[15px] font-bold">Historique</h2>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {HISTORY.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium">{h.l}</span>
                  <span className="text-[12px] text-[var(--fg-soft)]">{h.d}</span>
                </span>
                <span className={`shrink-0 text-[14px] font-bold ${h.v > 0 ? 'text-[var(--color-teal)]' : 'text-[var(--fg)]'}`}>
                  {h.v > 0 ? '+' : ''}{h.v}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="h-fit p-5">
          <p className="flex items-center gap-2 text-[15px] font-bold"><Coins size={16} className="text-[var(--color-teal)]" /> Pack ponctuel</p>
          <p className="mt-1.5 text-[13.5px] text-[var(--fg-soft)]">
            Besoin de plus ce mois-ci ? 20 crédits, valables 6 mois, sans toucher à ton abonnement.
          </p>
          <p className="mt-4 flex items-baseline gap-1">
            <span className="text-[30px] font-extrabold tracking-[-0.03em]">15</span>
            <span className="text-[14px] font-semibold text-[var(--fg-soft)]">€</span>
          </p>
          <ul className="mt-3 space-y-2 text-[13px]">
            {['20 crédits · environ 10 vidéos', 'Valables 6 mois', 'Achat unique'].map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check size={14} className="mt-0.5 shrink-0 text-[var(--color-accent)]" strokeWidth={3} />
                <span className="text-[var(--fg-soft)]">{f}</span>
              </li>
            ))}
          </ul>
          <Button className="mt-5 w-full" size="lg">Acheter le pack</Button>
        </Card>
      </div>
    </AppShell>
  );
}
