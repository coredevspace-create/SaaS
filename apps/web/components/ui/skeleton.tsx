import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div aria-hidden className={cn('animate-shimmer rounded-xl bg-fg/6', className)} {...props} />;
}
