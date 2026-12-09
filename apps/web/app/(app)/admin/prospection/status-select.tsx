'use client';

import { useOptimistic, useTransition } from 'react';
import { Select } from '@/components/ui/select';
import { PROSPECT_STATUSES } from '@/lib/crm/statuses';
import type { ProspectStatus } from '@/lib/supabase/types';
import { fr } from '@/messages/fr';
import { changerStatut } from './actions';

/**
 * Changement de statut depuis le tableau ou depuis la fiche.
 *
 * Optimiste : la valeur affichée change tout de suite, et revient d'elle-même
 * si le serveur refuse — gérer des centaines de créateurs ne doit pas
 * imposer une attente réseau à chaque clic.
 */
export function StatusSelect({ id, status, label }: { id: string; status: ProspectStatus; label?: string }) {
  const [enCours, demarrer] = useTransition();
  const [vu, poser] = useOptimistic(status);

  return (
    <Select
      aria-label={label ?? fr.crm.changeStatus}
      className="w-40"
      value={vu}
      disabled={enCours}
      onChange={(e) => {
        const neuf = e.target.value as ProspectStatus;
        demarrer(async () => {
          poser(neuf);
          await changerStatut(id, neuf);
        });
      }}
    >
      {PROSPECT_STATUSES.map((s) => (
        <option key={s} value={s}>
          {fr.crm.statuses[s]}
        </option>
      ))}
    </Select>
  );
}
