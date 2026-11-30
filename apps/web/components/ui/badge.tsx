import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3.5',
  {
    variants: {
      tone: {
        neutral: 'border-line bg-fg/5 text-fg/80',
        accent: 'border-accent/40 bg-accent-soft text-accent-ink',
        teal: 'border-teal/30 bg-teal-soft text-teal',
        gain: 'border-gain/30 bg-gain-soft text-gain',
        warn: 'border-warn/30 bg-warn-soft text-warn',
      },
      /** Labels (RECOMMANDÉ) en capitales ; statuts en casse normale. */
      label: { true: 'text-[10.5px] tracking-wide uppercase', false: '' },
    },
    defaultVariants: { tone: 'neutral', label: false },
  },
);

export function Badge({
  className,
  tone,
  label,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, label }), className)} {...props} />;
}
