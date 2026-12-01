import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/ui';

/* Bouton. Mesuré sur la référence : rayon 8px — PAS pleinement arrondi —,
   graisse 600, 14px. L'accent cramoisi porte toutes les actions primaires. */
type BtnProps = {
  variant?: 'primary' | 'ghost' | 'outline';
  size?: 'md' | 'lg';
  href?: string;
  className?: string;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant = 'primary', size = 'md', href, className, children, ...rest }: BtnProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[8px] font-semibold ' +
    'transition-[transform,background-color,box-shadow] duration-150 active:scale-[0.98] ' +
    'disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap';
  const sizes = { md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-[15px]' }[size];
  const variants = {
    primary: 'bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-dark)] shadow-[0_6px_18px_rgb(224_20_74/0.28)]',
    outline: 'border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:border-[var(--fg-soft)]',
    ghost: 'text-[var(--fg)] hover:bg-black/[0.04]',
  }[variant];
  const cls = cn(base, sizes, variants, className);
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button className={cls} {...rest}>{children}</button>;
}

/* Carte : fond BLANC, filet 1px, ombre douce. Jamais de fond pastel. */
export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[14px] border border-[var(--line)] bg-[var(--surface)]',
        'shadow-[0_1px_2px_rgb(22_24_35/0.04),0_8px_24px_rgb(22_24_35/0.06)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

/* Pastille de statut : pleinement arrondie, fond pastel, texte dense. */
export function Pill({ tone = 'neutral', className, children }: {
  tone?: 'accent' | 'teal' | 'neutral' | 'warn';
  className?: string; children: React.ReactNode;
}) {
  const tones = {
    accent: 'bg-[#ffe4ea] text-[var(--color-accent-dark)]',
    teal: 'bg-[#e7f3ee] text-[var(--color-teal)]',
    warn: 'bg-[#ffede4] text-[#9a4a1f]',
    neutral: 'bg-black/[0.05] text-[var(--fg-soft)]',
  }[tone];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', tones, className)}>
      {children}
    </span>
  );
}

/* Tuile d'icône : carré arrondi, fond pastel, icône en encre. */
export function IconTile({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-[var(--fg)]', className)}>
      {children}
    </span>
  );
}

export function Section({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('px-4 sm:px-6', className)} {...rest}>
      <div className="mx-auto w-full max-w-[1120px]">{children}</div>
    </section>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-accent)]">
      {children}
    </p>
  );
}
