import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * Tuile de statistique, partagée par le CRM et le tableau de bord affilié :
 * une valeur, son libellé, et une précision facultative. Pas de graphique —
 * ces chiffres se lisent, ils ne se comparent pas dans le temps.
 */
export function StatTile({
  label,
  value,
  hint,
  tone,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'accent' | 'gain';
  className?: string;
}) {
  return (
    <Card className={cn('p-4', className)}>
      <p className="text-[12.5px] font-medium text-muted">{label}</p>
      <p
        className={cn(
          'mt-1 text-2xl font-bold tracking-tight tabular-nums',
          tone === 'accent' && 'text-accent-ink',
          tone === 'gain' && 'text-gain',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-[12px] leading-snug text-subtle">{hint}</p>}
    </Card>
  );
}
