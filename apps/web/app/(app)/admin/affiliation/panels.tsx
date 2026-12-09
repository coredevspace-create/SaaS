'use client';

import { useState, useTransition } from 'react';
import { BadgeCheck, Ban, Check, Hourglass, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldHint, Input, Label } from '@/components/ui/input';
import { fr } from '@/messages/fr';
import { changerStatutAffilie, enregistrerReglages, enregistrerVersement, validerCommissionsMures } from './actions';

const AD = fr.adminAffiliate;

function useAction() {
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const lancer = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    demarrer(async () => {
      setMessage(null);
      const r = await fn();
      setMessage({ ok: r.ok, texte: r.message ?? (r.ok ? AD.saved : AD.failed) });
    });
  return { message, enCours, lancer };
}

const Message = ({ m }: { m: { ok: boolean; texte: string } | null }) =>
  m ? (
    <p
      role="status"
      className={
        m.ok
          ? 'rounded-xl border border-gain/30 bg-gain-soft px-3.5 py-2.5 text-sm text-gain'
          : 'rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink'
      }
    >
      {m.texte}
    </p>
  ) : null;

/** Réglages du programme. Un seul endroit où le taux existe. */
export function Reglages({ valeurs }: { valeurs: { rate: number; window: number; months: number; hold: number; minPayout: number } }) {
  const [v, setV] = useState(valeurs);
  const { message, enCours, lancer } = useAction();
  const champ = (k: keyof typeof v) => ({
    value: String(v[k]),
    inputMode: 'decimal' as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV((p) => ({ ...p, [k]: e.target.value.replace(',', '.') as unknown as number })),
  });

  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-base font-semibold">{AD.settings}</h2>
        <FieldHint className="mt-0.5">{AD.settingsLead}</FieldHint>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Champ id="s-rate" label={AD.rate}>
          <Input id="s-rate" {...champ('rate')} />
        </Champ>
        <Champ id="s-win" label={AD.window}>
          <Input id="s-win" {...champ('window')} />
        </Champ>
        <Champ id="s-mon" label={AD.months}>
          <Input id="s-mon" {...champ('months')} />
        </Champ>
        <Champ id="s-hold" label={AD.hold}>
          <Input id="s-hold" {...champ('hold')} />
        </Champ>
        <Champ id="s-min" label={AD.minPayout}>
          <Input id="s-min" {...champ('minPayout')} />
        </Champ>
      </div>
      <Message m={message} />
      <div className="flex flex-wrap gap-2">
        <Button size="md" disabled={enCours} onClick={() => lancer(() => enregistrerReglages(v))}>
          <Check aria-hidden /> {AD.save}
        </Button>
        <Button size="md" variant="secondary" disabled={enCours} onClick={() => lancer(() => validerCommissionsMures())}>
          <Hourglass aria-hidden /> {AD.approveMatured}
        </Button>
      </div>
      <FieldHint>{AD.rateHint}</FieldHint>
    </Card>
  );
}

/** Actions sur un affilié : valider, suspendre, verser ce qui est dû. */
export function LigneActions({ id, status, due }: { id: string; status: string; due: string }) {
  const { message, enCours, lancer } = useAction();
  const [methode, setMethode] = useState('');
  const [reference, setReference] = useState('');
  const [verser, setVerser] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {status !== 'active' && (
          <Button size="sm" disabled={enCours} onClick={() => lancer(() => changerStatutAffilie({ id, status: 'active' }))}>
            <BadgeCheck aria-hidden /> {AD.activate}
          </Button>
        )}
        {status === 'active' && (
          <Button size="sm" variant="secondary" disabled={enCours} onClick={() => lancer(() => changerStatutAffilie({ id, status: 'suspended' }))}>
            <Ban aria-hidden /> {AD.suspend}
          </Button>
        )}
        <Button size="sm" variant="secondary" disabled={enCours} onClick={() => setVerser((o) => !o)}>
          <Wallet aria-hidden /> {AD.payout} ({due})
        </Button>
      </div>

      {verser && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-fg/4 p-3">
          <div>
            <Label htmlFor={`m-${id}`} className="mb-1 block text-[12px]">
              {AD.method}
            </Label>
            <Input id={`m-${id}`} className="h-9 w-36" value={methode} onChange={(e) => setMethode(e.target.value)} placeholder="PayPal" />
          </div>
          <div>
            <Label htmlFor={`r-${id}`} className="mb-1 block text-[12px]">
              {AD.reference}
            </Label>
            <Input id={`r-${id}`} className="h-9 w-40" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <Button size="sm" disabled={enCours} onClick={() => lancer(() => enregistrerVersement({ affiliateId: id, method: methode, reference }))}>
            {AD.confirmPayout}
          </Button>
        </div>
      )}

      <Message m={message} />
    </div>
  );
}

const Champ = ({ id, label, children }: { id: string; label: string; children: React.ReactNode }) => (
  <div>
    <Label htmlFor={id} className="mb-1.5 block text-[12.5px]">
      {label}
    </Label>
    {children}
  </div>
);
