import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'group inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[transform,background-color,border-color,color,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-on-accent shadow-accent hover:-translate-y-px hover:bg-accent/92 active:translate-y-0',
        secondary: 'border border-line-strong bg-transparent text-fg hover:bg-fg/4',
        ghost: 'text-fg hover:bg-fg/5',
        link: 'h-auto px-0 text-fg underline-offset-4 hover:underline',
        danger: 'border border-accent/40 bg-accent-soft text-accent-ink hover:border-accent/70',
      },
      size: {
        lg: 'h-12 rounded-xl px-8 text-[15px]',
        /* Boutons de la landing sombre : 52 px, coins modérés, lueur au survol.
           Le remplissage ne change PAS au survol : il porte le contraste du
           libellé (#1a0a00 sur #ff6b1a, 6,78:1) et l'éclaircir le dégraderait.
           C'est donc la lueur qui marque l'état. */
        cinema: 'h-[52px] rounded-md px-8 text-base hover:shadow-[var(--accent-glow)]',
        md: 'h-10 rounded-xl px-5 text-sm',
        sm: 'h-9 rounded-lg px-3.5 text-sm',
        icon: 'size-9 rounded-lg',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'primary', size: 'lg' },
  },
);

type Props = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Flèche qui glisse au survol, pour les appels à l'action. */
    arrow?: boolean;
  };

export function Button({ className, variant, size, asChild, arrow, children, ...props }: Props) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp className={cn(buttonVariants({ variant, size }), className)} {...props}>
      {asChild ? (
        children
      ) : (
        <>
          {children}
          {arrow && <ArrowRight aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5" />}
        </>
      )}
    </Comp>
  );
}

/** Flèche à placer dans un Button asChild (le Slot n'accepte qu'un enfant). */
export function ArrowIcon() {
  return <ArrowRight aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5" />;
}
