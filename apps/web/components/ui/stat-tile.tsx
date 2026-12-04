import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * Tuile de statistique, partagée par le CRM et le tableau de bord affilié :
 * une valeur, son libellé, et une précision facultative. Pas de graphique —
 * ces chiffres se lisent, ils ne se comparent pas dans le temps.
 *
 * `href` en fait un filtre rapide (le CRM s'en sert : taper « Intéressés »
 * filtre la liste). `dense` resserre la tuile sur téléphone, là où sept
 * d'entre elles repousseraient la liste hors de l'écran.
 */
export function StatTile({
  label,
  value,
  hint,
  tone,
  href,
  active,
  className,
  dense,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'accent' | 'gain';
  href?: string;
  active?: boolean;
  className?: string;
  dense?: boolean;
}) {
  const contenu = (
    <>
      <p className={cn('font-medium text-muted', dense ? 'text-[11.5px] sm:text-[12.5px]' : 'text-[12.5px]')}>{label}</p>
      <p
        className={cn(
          'mt-1 font-bold tracking-tight tabular-nums',
          dense ? 'text-xl sm:text-2xl' : 'text-2xl',
          tone === 'accent' && 'text-accent-ink',
          tone === 'gain' && 'text-gain',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-[12px] leading-snug text-subtle">{hint}</p>}
    </>
  );

  const classes = cn(dense ? 'p-3 sm:p-4' : 'p-4', active && 'border-accent/50 bg-accent-soft', className);

  if (!href) return <Card className={classes}>{contenu}</Card>;
  // Card est un <div> : pour une tuile cliquable, le lien porte lui-même
  // l'habillage, plutôt qu'un <a> enroulé dans un <div> enroulé dans rien.
  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      className={cn('block rounded-2xl border border-line bg-raised/80 transition-colors hover:border-line-strong hover:bg-fg/[0.03]', classes)}
    >
      {contenu}
    </Link>
  );
}
