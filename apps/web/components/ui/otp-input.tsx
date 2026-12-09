'use client';

import { useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const LONGUEUR = 6;
const chiffres = (s: string) => s.replace(/\D/g, '');

/**
 * Saisie d'un code à 6 chiffres, une case par chiffre.
 *
 * Remplissage automatique sur mobile : `autocomplete="one-time-code"` ne vaut
 * que sur la PREMIÈRE case. iOS y injecte alors le code entier d'un coup —
 * d'où le découpage dans `poser()`, qui traite indifféremment une frappe, un
 * collage et un remplissage automatique.
 *
 * Clavier : ← →, Retour arrière qui recule quand la case est vide, Début/Fin.
 * Chaque case porte son propre libellé (« Chiffre 3 sur 6 ») ; le groupe est
 * décrit par le libellé passé en `label`, et l'erreur éventuelle par
 * `describedBy`, pour que le lecteur d'écran annonce les deux.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  label,
  digitLabel,
  describedBy,
  invalid,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (code: string) => void;
  /** Appelé dès que les 6 chiffres sont là (envoi automatique). */
  onComplete?: (code: string) => void;
  label: string;
  /** Gabarit du libellé d'une case, avec {n} — ex. « Chiffre {n} sur 6 ». */
  digitLabel: (n: number) => string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const groupe = useId();
  const cases = useRef<(HTMLInputElement | null)[]>([]);
  const [actif, setActif] = useState(0);

  const focus = (i: number) => {
    const el = cases.current[Math.max(0, Math.min(LONGUEUR - 1, i))];
    el?.focus();
    el?.select();
  };

  /** Pose `entree` à partir de la case `i`, puis déplace le curseur. */
  const poser = (i: number, entree: string) => {
    const ajout = chiffres(entree);
    if (!ajout) return;
    const avant = value.padEnd(LONGUEUR, ' ').slice(0, i);
    const code = (avant + ajout).slice(0, LONGUEUR).trimEnd();
    onChange(code);
    const suivant = Math.min(i + ajout.length, LONGUEUR - 1);
    requestAnimationFrame(() => focus(suivant));
    if (code.length === LONGUEUR) onComplete?.(code);
  };

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      className="flex justify-between gap-1.5 sm:gap-2"
    >
      {Array.from({ length: LONGUEUR }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            cases.current[i] = el;
          }}
          id={`${groupe}-${i}`}
          // `text` et non `number` : le second affiche des flèches, refuse le
          // collage de certains formats et casse le compteur de caractères.
          type="text"
          inputMode="numeric"
          // Uniquement sur la première case : ailleurs, iOS proposerait six
          // fois le même code et n'en poserait qu'un chiffre.
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          // maxLength 1 pour la frappe, mais le collage passe par onPaste,
          // qui lit le presse-papiers entier.
          maxLength={1}
          pattern="[0-9]*"
          aria-label={digitLabel(i + 1)}
          aria-invalid={invalid ? true : undefined}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          value={value[i] ?? ''}
          onFocus={() => setActif(i)}
          onChange={(e) => poser(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            poser(0, e.clipboardData.getData('text'));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
              else if (i > 0) {
                onChange(value.slice(0, i - 1) + value.slice(i));
                focus(i - 1);
              }
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              focus(i - 1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              focus(i + 1);
            } else if (e.key === 'Home') {
              e.preventDefault();
              focus(0);
            } else if (e.key === 'End') {
              e.preventDefault();
              focus(value.length);
            }
          }}
          className={cn(
            'h-14 w-full min-w-0 rounded-xl border bg-surface text-center text-xl font-bold tabular-nums text-fg',
            'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25 disabled:opacity-50',
            invalid ? 'border-accent-ink' : actif === i ? 'border-accent' : 'border-line-strong',
          )}
        />
      ))}
    </div>
  );
}
