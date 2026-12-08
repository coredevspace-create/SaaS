'use client';

import { useLayoutEffect, useRef, useState } from 'react';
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
 * L'indicateur actif glisse entre les options : une pastille positionnée sur
 * l'option active, déplacée par une transition CSS (coupée par
 * prefers-reduced-motion dans globals.css). D'abord écrit avec framer-motion,
 * remplacé pour retirer ~140 Ko de JS de la landing (mesuré au Lighthouse).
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
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const activeIndex = options.findIndex((o) => o.value === value);

  // Position de l'option active, relevée après le rendu et au redimensionnement.
  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[activeIndex];
      if (el) setBox({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    const el = refs.current[activeIndex];
    if (el?.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [activeIndex, options.length]);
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
    <div
        role="radiogroup"
        aria-label={label}
        className={cn(
          'relative isolate inline-flex max-w-full gap-1 rounded-full border border-line-strong bg-raised p-1',
          wrap ? 'flex-wrap rounded-2xl' : 'overflow-x-auto',
          className,
        )}
      >
        {box && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 -z-10 rounded-full bg-accent shadow-accent transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.3,1.2,0.4,1)]"
            style={{ width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }}
          />
        )}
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
                'relative inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors disabled:opacity-40',
                size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-9 px-4 text-sm',
                /* Sur le remplissage orange, c'est --on-accent (#1a0a00,
                   6,78:1) et jamais le blanc, qui n'y est qu'à 2,84:1 —
                   relevé par l'audit `color-contrast`. */
                active ? 'text-on-accent' : 'text-fg/75 hover:text-fg',
              )}
            >
              {/* Avant la mesure (premier rendu serveur), fond plein sur l'option active. */}
              {active && !box && <span aria-hidden className="absolute inset-0 -z-10 rounded-full bg-accent" />}
              {o.label}
              {o.hint && (
                <span className={cn('text-[11px] font-semibold', active ? 'text-on-accent/85' : 'text-teal')}>{o.hint}</span>
              )}
            </button>
          );
        })}
      </div>
  );
}
