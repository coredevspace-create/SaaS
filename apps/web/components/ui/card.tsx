import { cn } from '@/lib/utils';

/** Carte : bordure fine, PAS d'ombre au repos ; la bordure se renforce au survol si interactive. */
export function Card({
  className,
  interactive,
  ...props
}: React.ComponentProps<'div'> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-line bg-raised/80',
        interactive && 'transition-colors hover:border-line-strong',
        className,
      )}
      {...props}
    />
  );
}
