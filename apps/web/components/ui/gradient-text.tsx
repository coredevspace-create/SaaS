import { cn } from '@/lib/utils';

/** Fin de titre en italique, dégradé turquoise → rose animé très lentement. */
export function GradientText({ className, ...props }: React.ComponentProps<'span'>) {
  return <span className={cn('text-gradient-live', className)} {...props} />;
}
