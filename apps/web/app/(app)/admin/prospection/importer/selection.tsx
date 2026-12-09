'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, Info, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/crm/bits';
import { fr, t } from '@/messages/fr';
import { importer, type Preparation } from './actions';
import { Enrichir } from './enrichir';

const C = fr.crm.import;

type Prep = Extract<Preparation, { ok: true }>;

type Fin = { crees: string[]; entretemps: string[]; ids: string[] };

/**
 * L'écran de sélection, commun au fichier d'export et au bouton du navigateur.
 *
 * Deux règles tiennent tout l'écran :
 *   · les « déjà dans le CRM » ne sont PAS cochables — ils ne seront pas
 *     recréés, et laisser croire le contraire n'aiderait personne ;
 *   · rien n'est créé sans un clic sur le bouton de validation.
 */
export function Selection({
  prep,
  source,
  providers,
  onRecommencer,
}: {
  prep: Prep;
  source: 'fichier' | 'bouton';
  providers: string[];
  onRecommencer: () => void;
}) {
  // Les nouveaux sont cochés par défaut : c'est ce qu'on vient chercher.
  const [coches, setCoches] = useState<Set<string>>(() => new Set(prep.nouveaux.map((n) => n.handle)));
  const [q, setQ] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [fin, setFin] = useState<Fin | null>(null);
  const [enCours, demarrer] = useTransition();

  const total = prep.nouveaux.length + prep.existants.length;
  const filtre = q.trim().toLowerCase();
  const nouveauxVus = useMemo(
    () => (filtre ? prep.nouveaux.filter((n) => n.handle.includes(filtre)) : prep.nouveaux),
    [prep.nouveaux, filtre],
  );
  const existantsVus = useMemo(
    () => (filtre ? prep.existants.filter((e) => e.handle.includes(filtre)) : prep.existants),
    [prep.existants, filtre],
  );

  const basculer = (handle: string) =>
    setCoches((s) => {
      const n = new Set(s);
      if (n.has(handle)) n.delete(handle);
      else n.add(handle);
      return n;
    });

  const creer = () =>
    demarrer(async () => {
      setErreur(null);
      const choisis = prep.nouveaux.filter((n) => coches.has(n.handle));
      const r = await importer(choisis, source === 'bouton' ? 'bouton' : 'fichier');
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      // `existing` au retour de la base, pour des comptes qu'on croyait
      // nouveaux : un autre import est passé entre l'aperçu et la validation.
      setFin({ crees: r.created, entretemps: r.existing, ids: r.ids });
    });

  /* ---------------- après création ---------------- */

  if (fin) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="p-6">
          <p className="flex size-10 items-center justify-center rounded-full bg-gain-soft text-gain">
            <Check aria-hidden className="size-5" />
          </p>
          <h1 className="mt-3 text-xl font-bold tracking-tight">{C.doneTitle}</h1>
          <p className="mt-1.5 text-sm text-muted">
            {t(fin.crees.length === 1 ? C.doneCreatedOne : C.doneCreated, { n: fin.crees.length })}
            {fin.entretemps.length > 0 && (
              <> · {t(fin.entretemps.length === 1 ? C.doneRacedOne : C.doneRaced, { n: fin.entretemps.length })}</>
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild size="md">
              <Link href="/admin/prospection?statut=a_qualifier">{C.doneSee}</Link>
            </Button>
            <Button variant="secondary" size="md" onClick={onRecommencer}>
              {C.doneAgain}
            </Button>
          </div>
        </Card>

        <Enrichir providers={providers} ids={fin.ids} />
      </div>
    );
  }

  /* ---------------- sélection ---------------- */

  const rien = total === 0;
  const toutConnu = prep.nouveaux.length === 0 && prep.existants.length > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{C.title}</h1>
        <p className="mt-1 text-sm text-muted">
          {rien
            ? C.none
            : t(total === 1 ? C.summaryOne : C.summary, {
                total,
                nouveaux: prep.nouveaux.length,
                existants: prep.existants.length,
              })}
        </p>
        {toutConnu && <p className="mt-2 text-sm font-medium text-gain">{C.allKnown}</p>}
      </div>

      {erreur && (
        <p role="alert" className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
          {erreur}
        </p>
      )}

      {prep.nouveaux.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[10rem] flex-1">
              <label htmlFor="imp-q" className="mb-1 block text-[12.5px] font-semibold text-muted">
                {C.search}
              </label>
              <Input id="imp-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" className="h-10" />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-10"
              onClick={() =>
                setCoches((s) =>
                  s.size === prep.nouveaux.length ? new Set() : new Set(prep.nouveaux.map((n) => n.handle)),
                )
              }
            >
              {coches.size === prep.nouveaux.length ? C.selectNone : C.selectAll}
            </Button>
          </div>

          <section>
            <h2 className="text-sm font-semibold">
              {C.newOnes} <span className="font-normal text-muted">({prep.nouveaux.length})</span>
            </h2>
            <ul className="mt-2.5 space-y-1.5">
              {nouveauxVus.map((n) => (
                <li key={n.handle}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-raised/80 px-3.5 py-2.5 text-sm hover:border-line-strong">
                    <input
                      type="checkbox"
                      checked={coches.has(n.handle)}
                      onChange={() => basculer(n.handle)}
                      className="size-4 shrink-0 accent-[rgb(var(--accent))]"
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">@{n.handle}</span>
                    {n.followedAt && <span className="shrink-0 text-[12px] text-subtle">{date(n.followedAt)}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {prep.existants.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold">
            {C.known} <span className="font-normal text-muted">({prep.existants.length})</span>
          </h2>
          <p className="mt-1 text-[12.5px] text-subtle">{C.knownHint}</p>
          <ul className="mt-2.5 space-y-1.5">
            {existantsVus.map((e) => (
              <li
                key={e.handle}
                className="flex items-center gap-3 rounded-xl border border-line bg-fg/[0.02] px-3.5 py-2.5 text-sm opacity-70"
              >
                <input type="checkbox" checked disabled aria-label={`@${e.handle} — ${C.known}`} className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate font-medium text-muted">@{e.handle}</span>
                {e.archived && <Badge tone="neutral">{C.archived}</Badge>}
                <StatusBadge status={e.status} />
                <Link
                  href={`/admin/prospection/${e.id}`}
                  className="-my-2 inline-flex shrink-0 items-center gap-1 py-2 text-[12.5px] font-medium text-muted hover:text-fg"
                >
                  {C.openSheet} <ExternalLink aria-hidden className="size-3" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {prep.illisibles.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <TriangleAlert aria-hidden className="size-4 text-warn" /> {C.unreadable}{' '}
            <span className="font-normal text-muted">({prep.illisibles.length})</span>
          </h2>
          <p className="mt-1 text-[12.5px] text-subtle">{C.unreadableHint}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {prep.illisibles.slice(0, 20).map((x, i) => (
              <li key={`${x}-${i}`} className="max-w-full truncate rounded-lg border border-line px-2 py-1 text-[12px] text-muted">
                {x}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-raised/95 p-3.5 backdrop-blur md:bottom-4">
        <p className="text-sm font-semibold tabular-nums">
          {t(coches.size === 1 ? C.selectedOne : C.selected, { n: coches.size })}
        </p>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="secondary" size="md" onClick={onRecommencer} disabled={enCours}>
            {C.cancel}
          </Button>
          <Button size="md" onClick={creer} disabled={enCours || coches.size === 0}>
            {enCours ? C.creating : C.create}
          </Button>
        </div>
      </div>

      {providers.length === 0 && (
        <p className="flex gap-2 text-[12.5px] leading-snug text-subtle">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {C.enrichOff}
        </p>
      )}
    </div>
  );
}

const dt = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' });
const date = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : dt.format(d);
};
