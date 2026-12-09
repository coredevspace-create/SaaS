'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { fr } from '@/messages/fr';

const B = fr.crm.bookmarklet;

/**
 * Le favori à glisser.
 *
 * L'adresse est posée après le rendu, par setAttribute : React assainit les
 * `href` commençant par `javascript:` et ce lien ne serait pas installable
 * autrement. Il n'est PAS cliquable ici — un clic sur cette page n'a aucun
 * sens, le code cherche la fenêtre d'abonnements de TikTok.
 */
export function BoutonFavori({ href, label }: { href: string; label: string }) {
  const lien = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    lien.current?.setAttribute('href', href);
  }, [href]);

  return (
    <a
      ref={lien}
      draggable
      onClick={(e) => e.preventDefault()}
      className="inline-flex h-10 cursor-grab items-center rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent shadow-accent active:cursor-grabbing"
    >
      {label}
    </a>
  );
}

/** Copie le code source du favori, pour qui préfère le relire ailleurs. */
export function CopierSource({ source }: { source: string }) {
  const [fait, setFait] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(source);
          setFait(true);
          setTimeout(() => setFait(false), 2000);
        } catch {
          /* presse-papiers refusé : le code reste sélectionnable */
        }
      }}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[13px] font-medium hover:bg-fg/5"
    >
      {fait ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
      <span aria-live="polite">{fait ? B.copied : B.copy}</span>
    </button>
  );
}
