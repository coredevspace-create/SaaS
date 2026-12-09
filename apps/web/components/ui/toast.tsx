'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Toast } from 'radix-ui';
import { Check, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Toasts discrets : « Enregistré », « Lien copié ».
 *
 * Ce qu'ils sont : un accusé de réception pour une action réussie, qui part
 * tout seul. Ce qu'ils ne sont PAS : une demande de confirmation, ni l'endroit
 * où annoncer une erreur bloquante — celle-ci s'affiche là où l'action a eu
 * lieu, près du champ ou du bouton concerné, et ne disparaît pas toute seule.
 *
 * `Toast.Provider` de Radix gère l'annonce aux lecteurs d'écran (role=status),
 * la mise en pause au survol et au focus, et le balayage pour fermer.
 */
type Ton = 'ok' | 'warn';
interface Message { id: number; texte: string; ton: Ton }

const Contexte = createContext<(texte: string, ton?: Ton) => void>(() => {});

/** À appeler depuis n'importe quel composant client sous <Toasts>. */
export const useToast = () => useContext(Contexte);

export function Toasts({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);

  const montrer = useCallback((texte: string, ton: Ton = 'ok') => {
    setMessages((m) => [...m, { id: Date.now() + Math.random(), texte, ton }]);
  }, []);

  // Sans useMemo, chaque rendu du provider (à chaque toast) donnerait une
  // nouvelle fonction et ferait re-rendre tous les consommateurs.
  const valeur = useMemo(() => montrer, [montrer]);

  return (
    <Contexte.Provider value={valeur}>
      <Toast.Provider swipeDirection="right" duration={3200}>
        {children}
        {messages.map((m) => (
          <Toast.Root
            key={m.id}
            onOpenChange={(ouvert) => !ouvert && setMessages((l) => l.filter((x) => x.id !== m.id))}
            className={cn(
              'flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]',
              'data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-2',
              m.ton === 'warn' ? 'border-warn/40 bg-warn-soft text-warn' : 'border-line bg-raised text-fg',
            )}
          >
            {m.ton === 'warn' ? (
              <TriangleAlert aria-hidden className="size-4 shrink-0" />
            ) : (
              <Check aria-hidden className="size-4 shrink-0 text-gain" strokeWidth={2.5} />
            )}
            <Toast.Description>{m.texte}</Toast.Description>
          </Toast.Root>
        ))}
        {/* Au-dessus de la barre d'onglets du bas sur téléphone, en bas à
            droite sur grand écran. */}
        <Toast.Viewport className="fixed inset-x-4 bottom-24 z-[60] flex flex-col gap-2 outline-none md:inset-x-auto md:right-6 md:bottom-6 md:w-80" />
      </Toast.Provider>
    </Contexte.Provider>
  );
}
