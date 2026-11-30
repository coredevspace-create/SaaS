import { cn } from '@/lib/utils';

/**
 * Carte-choix adossée à un vrai <input type="radio|checkbox"> : flèches,
 * espace et lecteurs d'écran fonctionnent sans code. L'input est masqué
 * visuellement mais reçoit le focus ; l'anneau s'affiche sur la carte.
 */
export function ChoiceCard({
  type = 'radio',
  className,
  children,
  inputProps,
}: {
  type?: 'radio' | 'checkbox';
  className?: string;
  children: React.ReactNode;
  inputProps: React.ComponentProps<'input'>;
}) {
  return (
    <label
      className={cn(
        'relative block cursor-pointer rounded-2xl border border-line bg-raised/80 transition-colors hover:border-line-strong',
        'has-[:checked]:border-accent has-[:checked]:ring-1 has-[:checked]:ring-accent/30',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
        'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50',
        className,
      )}
    >
      <input type={type} className="peer sr-only" {...inputProps} />
      {children}
    </label>
  );
}
