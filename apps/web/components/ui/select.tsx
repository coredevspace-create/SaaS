import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Liste déroulante native, stylée : accessible et utilisable au pouce sur mobile. */
export function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      <select
        className="h-11 w-full appearance-none rounded-xl border border-line-strong bg-surface pr-9 pl-3.5 text-[14.5px] text-fg transition-colors focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:outline-none disabled:opacity-50"
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
    </span>
  );
}
