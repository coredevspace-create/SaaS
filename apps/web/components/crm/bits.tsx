'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { fr } from '@/messages/fr';
import type { ProspectStatus } from '@/lib/supabase/types';

const C = fr.crm;

/**
 * Photo de profil TikTok, avec repli sur les initiales.
 *
 * Les URL d'avatar servies par TikTok sont SIGNÉES et expirent au bout de
 * quelques semaines : une fiche de six mois affichera une image morte. Le
 * repli n'est donc pas une précaution, c'est le cas courant.
 */
export function Avatar({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  const [casse, setCasse] = useState(false);
  const initiales = name.replace(/^@/, '').slice(0, 2).toUpperCase();
  const style = { width: size, height: size } as const;
  if (!src || casse) {
    return (
      <span
        aria-hidden
        style={style}
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent-ink"
      >
        {initiales}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- domaine TikTok variable et URL signée : pas d'optimiseur Next.
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      style={style}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setCasse(true)}
      className="shrink-0 rounded-full object-cover"
    />
  );
}

/** Couleur du statut : l'œil doit trier la colonne sans lire. */
const TONS: Record<ProspectStatus, 'neutral' | 'accent' | 'teal' | 'gain' | 'warn'> = {
  nouveau: 'neutral',
  a_contacter: 'accent',
  contacte: 'teal',
  en_attente: 'neutral',
  interesse: 'warn',
  accepte: 'gain',
  refuse: 'neutral',
  sans_reponse: 'neutral',
};

export const StatusBadge = ({ status }: { status: ProspectStatus }) => (
  <Badge tone={TONS[status]}>{C.statuses[status]}</Badge>
);

/**
 * Score sur 100. La pastille colorée double l'information chiffrée ; la
 * couleur seule ne porte jamais le sens (le nombre est toujours écrit).
 */
export function Score({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted">—</span>;
  const ton = value >= 75 ? 'bg-gain' : value >= 50 ? 'bg-warn' : 'bg-fg/25';
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span aria-hidden className={cn('size-2 rounded-full', ton)} />
      {value}
    </span>
  );
}

/** « 128,4 k », « 4,1 M » — lisible d'un coup d'œil dans un tableau. */
export function compact(n: number | null): string {
  if (n === null) return '—';
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Bouton « copier », rendu discret pour une cellule de tableau. */
export function CopyInline({ text, label }: { text: string; label: string }) {
  const [fait, setFait] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-medium text-fg hover:bg-fg/5"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setFait(true);
          setTimeout(() => setFait(false), 1800);
        } catch {
          /* presse-papiers refusé : on ne casse pas la page */
        }
      }}
    >
      {fait ? <Check aria-hidden className="size-3.5 text-gain" /> : <Copy aria-hidden className="size-3.5" />}
      <span aria-live="polite">{fait ? C.copied : C.copyEmail}</span>
    </button>
  );
}

/** Valeur ou « Non disponible » — jamais un tiret muet sur une fiche. */
export const Valeur = ({ children }: { children: React.ReactNode }) =>
  children === null || children === undefined || children === '' ? (
    <span className="text-muted italic">{C.unavailable}</span>
  ) : (
    <>{children}</>
  );
