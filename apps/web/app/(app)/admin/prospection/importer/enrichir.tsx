'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Info, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { fr, t } from '@/messages/fr';
import { rafraichir } from '../actions';
import { aCompleter } from './actions';

const C = fr.crm.import;

/** Une fiche à la fois, et une pause entre deux : on reste un visiteur poli. */
const PAUSE_MS = 1500;

/**
 * Complète les fiches importées depuis le fournisseur configuré.
 *
 * Trois exigences, et comment elles sont tenues :
 *   · débit limité — une fiche toutes les 1,5 s, jamais en parallèle ;
 *   · reprise après erreur — une fiche qui échoue est comptée et la boucle
 *     continue ; la liste restante est RELUE depuis la base (fetched_at est
 *     nul tant qu'une fiche n'a pas été complétée), donc fermer l'onglet puis
 *     revenir reprend là où on en était ;
 *   · avancement visible — compteur, bouton d'arrêt, et le décompte des
 *     fiches qui n'ont pas pu être complétées.
 */
export function Enrichir({ providers, ids }: { providers: string[]; ids: string[] }) {
  const [restants, setRestants] = useState<string[]>(ids);
  const [fait, setFait] = useState(0);
  const [echecs, setEchecs] = useState(0);
  const [etat, setEtat] = useState<'repos' | 'marche' | 'fini'>('repos');
  const stop = useRef(false);

  // Sans identifiants au retour de l'import (mode aperçu, ou import repris
  // plus tard), on redemande à la base ce qui reste à compléter.
  useEffect(() => {
    if (ids.length > 0 || providers.length === 0) return;
    let vivant = true;
    aCompleter()
      .then((l) => vivant && setRestants(l.map((x) => x.id)))
      .catch(() => {});
    return () => {
      vivant = false;
    };
  }, [ids.length, providers.length]);

  const lancer = useCallback(async () => {
    stop.current = false;
    setEtat('marche');
    let liste = restants;
    if (liste.length === 0) {
      liste = (await aCompleter()).map((x) => x.id);
      setRestants(liste);
    }
    let ok = 0;
    let ko = 0;
    for (const id of liste) {
      if (stop.current) break;
      try {
        const r = await rafraichir(id);
        if (r.ok) ok += 1;
        else ko += 1;
      } catch {
        // Une fiche qui échoue ne doit pas arrêter les 400 suivantes.
        ko += 1;
      }
      setFait(ok + ko);
      setEchecs(ko);
      if (!stop.current) await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
    setEtat(stop.current ? 'repos' : 'fini');
  }, [restants]);

  if (providers.length === 0) {
    return (
      <Card className="p-5">
        <p className="flex gap-2 text-[13px] leading-snug text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" /> {C.enrichOff}
        </p>
      </Card>
    );
  }

  const total = restants.length;

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">{C.enrichStart}</h2>

      {etat === 'marche' ? (
        <>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            <span aria-live="polite">{t(C.enrich, { fait, total })}</span>
          </p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-fg/10">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${total ? Math.round((fait / total) * 100) : 0}%` }}
            />
          </div>
          <Button
            variant="secondary"
            size="md"
            className="mt-3.5"
            onClick={() => {
              stop.current = true;
            }}
          >
            {C.enrichStop}
          </Button>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {etat === 'fini' ? C.enrichDone : t(C.enrich, { fait, total })}
            {echecs > 0 && <> {t(C.enrichFailed, { n: echecs })}</>}
          </p>
          {total > 0 && etat !== 'fini' && (
            <Button size="md" className="mt-3.5" onClick={lancer}>
              <RefreshCw aria-hidden /> {fait > 0 ? C.enrichResume : C.enrichStart}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
