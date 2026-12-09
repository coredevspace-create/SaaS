'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ChevronLeft } from 'lucide-react';
import { START_STEPS, stepProgress, type StartStep } from '@storybloc/shared';
import { EVENTS, track } from '@/lib/start/track';
import { cn } from '@/lib/utils';

/**
 * Cadre commun des écrans du parcours : barre de progression, retour, titre,
 * et bouton collé en bas.
 *
 * Le changement d'écran est annoncé par aria-live : sans ça, un lecteur
 * d'écran ne signale rien, puisque l'URL change mais pas la page.
 */
export function StepFrame({
  step, title, subtitle, children, footer,
}: {
  step: StartStep;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const i = START_STEPS.indexOf(step);

  useEffect(() => {
    track(EVENTS.stepViewed, { step });
    // Le focus repart sur le titre à chaque écran : au clavier, on reprend au
    // bon endroit plutôt qu'en haut de document.
    heading.current?.focus();
  }, [step]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-bg/90 px-4 pt-4 pb-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="-ml-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-white/5 hover:text-fg"
            aria-label="Revenir à la question précédente"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <div
            className="h-1 flex-1 overflow-hidden rounded-full bg-fg/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stepProgress(step)}
            aria-label={`Question ${i} sur ${START_STEPS.length - 1}`}
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${Math.max(4, stepProgress(step))}%` }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-40 sm:px-6">
        <h1 ref={heading} tabIndex={-1} className="mt-6 text-[28px] leading-[1.1] font-bold tracking-tight outline-none sm:text-[34px]">
          {title}
        </h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
        <div aria-live="polite" className="sr-only">{title}</div>
        <div className="mt-7">{children}</div>
      </main>

      {footer && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
          <div className="mx-auto max-w-xl">{footer}</div>
        </div>
      )}
    </div>
  );
}

/** Grande carte d'option, façon liste : tuile d'icône, libellé, radio. */
export function OptionCard({
  selected, onSelect, icon, label, hint, disabled, soon,
}: {
  selected: boolean;
  onSelect: () => void;
  icon?: React.ReactNode;
  label: string;
  hint?: string;
  disabled?: boolean;
  soon?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-left transition-colors',
        disabled
          ? 'cursor-not-allowed border-dashed border-line text-subtle'
          : selected
            ? 'border-accent bg-accent/10'
            : 'border-line bg-surface hover:border-line-strong hover:bg-raised',
      )}
    >
      {icon && (
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg', selected ? 'bg-accent text-on-accent' : 'bg-white/5 text-muted')}>
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">
          {label}
          {soon && <span className="ml-2 text-[12px] font-medium text-subtle">Bientôt</span>}
        </span>
        {hint && <span className="mt-0.5 block text-[13px] text-muted">{hint}</span>}
      </span>
      <span
        aria-hidden
        className={cn('size-5 shrink-0 rounded-full border-2', selected ? 'border-accent bg-accent' : 'border-white/25')}
      />
    </button>
  );
}

/** Carte visuelle 4:5, pour les écrans à images (décors). */
export function VisualCard({
  selected, onSelect, label, disabled, soon, children,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  disabled?: boolean;
  soon?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'group relative overflow-hidden rounded-xl border text-left transition-colors',
        disabled ? 'cursor-not-allowed border-dashed border-line opacity-60' : selected ? 'border-accent' : 'border-line hover:border-line-strong',
      )}
    >
      <span className="relative block aspect-[4/5] w-full bg-surface">{children}</span>
      {/* Le libellé est posé SUR l'image, pas sur la page : il reste donc
          blanc sur son dégradé noir, maintenant que la page est blanche.
          Sans couleur explicite il héritait de --fg, devenu noir — du noir
          sur du noir. */}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 text-[14px] font-semibold text-white">
        {label}
        {soon && <span className="ml-1.5 text-[12px] font-medium text-white/70">Bientôt</span>}
      </span>
      {selected && (
        <span aria-hidden className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-accent text-[13px] font-bold text-on-accent">✓</span>
      )}
    </button>
  );
}

export function StartFooterNote() {
  return (
    <p className="mt-3 text-center text-[11.5px] text-subtle">
      En continuant, tu acceptes les{' '}
      <Link href="/cgv" className="underline underline-offset-2">CGV</Link> et la{' '}
      <Link href="/confidentialite" className="underline underline-offset-2">politique de confidentialité</Link>.
    </p>
  );
}
