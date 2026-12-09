'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Archive, Search, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PROSPECT_STATUSES } from '@/lib/crm/statuses';
import { fr } from '@/messages/fr';

const C = fr.crm;

/**
 * Recherche, filtres et tri. Tout passe par l'URL : l'état est partageable,
 * le bouton Retour fonctionne, et le filtrage reste fait par PostgreSQL —
 * la page est un composant serveur, elle se re-rend avec les bonnes lignes.
 *
 * La recherche est différée de 300 ms : taper « mina » ne doit pas lancer
 * quatre requêtes.
 */
export function Filters({ niches, archived }: { niches: string[]; archived: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [enCours, demarrer] = useTransition();
  const [q, setQ] = useState(params.get('q') ?? '');
  const premier = useRef(true);

  const aller = (modifier: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(params.toString());
    modifier(p);
    demarrer(() => router.replace(`${path}${p.toString() ? `?${p}` : ''}`, { scroll: false }));
  };

  useEffect(() => {
    // Au premier rendu, l'URL est déjà bonne : ne pas la réécrire.
    if (premier.current) {
      premier.current = false;
      return;
    }
    const id = setTimeout(() => aller((p) => (q.trim() ? p.set('q', q.trim()) : p.delete('q'))), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-wrap items-end gap-3" data-busy={enCours || undefined}>
      <div className="min-w-[12rem] flex-1">
        <label htmlFor="crm-q" className="mb-1 block text-[12.5px] font-semibold text-muted">
          {C.search}
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input
            id="crm-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={C.searchPlaceholder}
            autoComplete="off"
            className="h-10 pl-10"
          />
        </div>
      </div>

      <div className="min-w-[9rem] flex-1 sm:flex-none">
        <label htmlFor="crm-statut" className="mb-1 block text-[12.5px] font-semibold text-muted">
          {C.filterStatus}
        </label>
        <Select
          id="crm-statut"
          className="w-full sm:w-40"
          value={params.get('statut') ?? 'tous'}
          onChange={(e) => aller((p) => (e.target.value === 'tous' ? p.delete('statut') : p.set('statut', e.target.value)))}
        >
          <option value="tous">{C.allStatuses}</option>
          {PROSPECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {C.statuses[s]}
            </option>
          ))}
        </Select>
      </div>

      {niches.length > 0 && (
        <div className="min-w-[9rem] flex-1 sm:flex-none">
          <label htmlFor="crm-niche" className="mb-1 block text-[12.5px] font-semibold text-muted">
            {C.filterNiche}
          </label>
          <Select
            id="crm-niche"
            className="w-full sm:w-40"
            value={params.get('niche') ?? ''}
            onChange={(e) => aller((p) => (e.target.value ? p.set('niche', e.target.value) : p.delete('niche')))}
          >
            <option value="">{C.allNiches}</option>
            {niches.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="min-w-[9rem] flex-1 sm:flex-none">
        <label htmlFor="crm-tri" className="mb-1 block text-[12.5px] font-semibold text-muted">
          {C.sort}
        </label>
        <Select
          id="crm-tri"
          className="w-full sm:w-40"
          value={params.get('tri') ?? 'recent'}
          onChange={(e) => aller((p) => (e.target.value === 'recent' ? p.delete('tri') : p.set('tri', e.target.value)))}
        >
          <option value="recent">{C.sorts.recent}</option>
          <option value="score">{C.sorts.score}</option>
          <option value="followers">{C.sorts.followers}</option>
        </Select>
      </div>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="h-10"
        onClick={() => aller((p) => (archived ? p.delete('archives') : p.set('archives', '1')))}
      >
        {archived ? <Undo2 aria-hidden /> : <Archive aria-hidden />}
        {archived ? C.hideArchived : C.showArchived}
      </Button>
    </div>
  );
}
