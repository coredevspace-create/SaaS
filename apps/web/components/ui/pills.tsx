'use client';

import { useId, useRef } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface PillOption<T extends string> {
  value: T;
  label: React.ReactNode;
  /** Texte annexe à droite du libellé (ex. « −17 % »). */
  hint?: React.ReactNode;
  disabled?: boolean;
}

/**
 * Sélecteur en pilules : un groupe de boutons radio (au sens ARIA).
 *
 * Clavier : Tab entre dans le groupe sur l'option active, ← → (et ↑ ↓) changent
 * l'option, Début/Fin vont aux extrémités — le comportement attendu d'un
 * radiogroup, que les lecteurs d'écran annoncent comme tel.
 * L'indicateur actif glisse entre les options (framer-motion `layoutId`), sauf
 * si l'utilisateur a demandé moins d'animations.
 */
export function Pills<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  className,
  wrap,
}: {
  options: PillOption<T>[];
  value: T;
  onChange: (v: T) => void;
  /** Nom accessible du groupe. */
  label: string;
  size?: 'sm' | 'md';
  className?: string;
  /** Autorise le retour à la ligne (beaucoup d'options sur mobile). */
  wrap?: boolean;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);

  const move = (from: number, dir: 1 | -1 | 'first' | 'last') => {
    let next: number | undefined;
    if (dir === 'first') next = enabled[0];
    else if (dir === 'last') next = enabled.at(-1);
    else {
      const pos = enabled.indexOf(from);
      next = enabled[(pos + dir + enabled.length) % enabled.length];
    }
    if (next === undefined) return;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };

  return (
    <LayoutGroup id={id}>
      <div
        role="radiogroup"
        aria-label={label}
        className={cn(
          'inline-flex max-w-full gap-1 rounded-full border border-line-strong bg-raised p-1',
          wrap ? 'flex-wrap rounded-2xl' : 'overflow-x-auto',
          className,
        )}
      >
        {options.map((o, i) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={o.disabled}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => {
                const k = e.key;
                if (k === 'ArrowRight' || k === 'ArrowDown') move(i, 1);
                else if (k === 'ArrowLeft' || k === 'ArrowUp') move(i, -1);
                else if (k === 'Home') move(i, 'first');
                else if (k === 'End') move(i, 'last');
                else return;
                e.preventDefault();
              }}
              className={cn(
                'relative isolate inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors disabled:opacity-40',
                size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-9 px-4 text-sm',
                active ? 'text-white' : 'text-fg/75 hover:text-fg',
              )}
            >
              {active && (
                <motion.span
                  layoutId="pill-active"
                  aria-hidden
                  className="absolute inset-0 -z-10 rounded-full bg-accent shadow-accent"
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }}
                />
              )}
              {o.label}
              {o.hint && (
                <span className={cn('text-[11px] font-semibold', active ? 'text-white/85' : 'text-teal')}>{o.hint}</span>
              )}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
