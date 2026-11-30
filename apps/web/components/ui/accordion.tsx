'use client';

import { Accordion as A } from 'radix-ui';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Accordion = A.Root;

export function AccordionItem({ className, ...props }: React.ComponentProps<typeof A.Item>) {
  return <A.Item className={cn('border-b border-line', className)} {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header className="flex">
      <A.Trigger
        className={cn(
          'group flex flex-1 items-center justify-between gap-4 py-5 text-left text-[16px] font-semibold text-fg transition-colors hover:text-accent-ink',
          className,
        )}
        {...props}
      >
        {children}
        <Plus aria-hidden className="size-5 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-45" />
      </A.Trigger>
    </A.Header>
  );
}

export function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof A.Content>) {
  return (
    <A.Content className="overflow-hidden text-[15px] text-muted" {...props}>
      <div className={cn('pb-5 leading-relaxed', className)}>{children}</div>
    </A.Content>
  );
}
