'use client';
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { startAnswersSchema, type StartAnswers } from '@storybloc/shared';

/**
 * Réponses du parcours, persistées en sessionStorage.
 *
 * sessionStorage et non localStorage : un parcours abandonné ne doit pas
 * ressurgir des semaines plus tard avec des réponses qu'on ne reconnaît plus.
 * Chaque accès est protégé — en navigation privée, avec les données de site
 * bloquées, ou pendant une capture de miniature, l'accès peut lever.
 *
 * On passe par `useSyncExternalStore` plutôt que par un effet d'hydratation :
 * lire sessionStorage dans un effet puis appeler setState déclenche un rendu
 * en cascade à chaque montage, et React le signale. Ici le serveur rend l'état
 * vide, le client lit le stockage au premier rendu, et les deux instantanés
 * sont explicites.
 */
const KEY = 'storybloc.start.v1';
const EMPTY: StartAnswers = { captionStyle: 'reference' };

/** Instantané courant. Mis à jour à l'écriture, relu depuis le stockage une
 *  seule fois par chargement de page. */
let snapshot: StartAnswers = EMPTY;
let hydrated = false;
const listeners = new Set<() => void>();

function load(): StartAnswers {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = startAnswersSchema.safeParse(JSON.parse(raw));
    // Un schéma qui a changé depuis la dernière visite ne doit pas bloquer le
    // parcours : on repart d'un état vide plutôt que de planter.
    return parsed.success ? parsed.data : EMPTY;
  } catch {
    return EMPTY;
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function getSnapshot(): StartAnswers {
  if (!hydrated) {
    hydrated = true;
    snapshot = load();
  }
  return snapshot;
}

/** Le serveur ne voit jamais les réponses : il rend toujours l'état vide. */
const getServerSnapshot = (): StartAnswers => EMPTY;

function publish(next: StartAnswers) {
  snapshot = next;
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); }
  catch { /* pas de persistance : le parcours continue en mémoire. */ }
  listeners.forEach((l) => l());
}

type Ctx = {
  answers: StartAnswers;
  set: (patch: Partial<StartAnswers>) => void;
  reset: () => void;
  /** Faux pendant le rendu serveur et le premier rendu client. */
  ready: boolean;
};

const StartCtx = createContext<Ctx | null>(null);

export function StartProvider({ children }: { children: React.ReactNode }) {
  const answers = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);

  const set = useCallback((patch: Partial<StartAnswers>) => {
    publish({ ...snapshot, ...patch });
  }, []);

  const reset = useCallback(() => {
    try { sessionStorage.removeItem(KEY); } catch { /* rien à nettoyer */ }
    publish(EMPTY);
  }, []);

  const value = useMemo(() => ({ answers, set, reset, ready }), [answers, set, reset, ready]);
  return <StartCtx.Provider value={value}>{children}</StartCtx.Provider>;
}

export function useStart() {
  const c = useContext(StartCtx);
  if (!c) throw new Error('useStart doit être utilisé dans <StartProvider>');
  return c;
}
