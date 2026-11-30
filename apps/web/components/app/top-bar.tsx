'use client';

import Link from 'next/link';
import { DropdownMenu } from 'radix-ui';
import { Coins, LogOut } from 'lucide-react';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { LOW_CREDITS } from '@/lib/pricing';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';

export function CreditBadge({ balance }: { balance: number }) {
  const low = balance < LOW_CREDITS;
  return (
    <Link
      href="/app/abonnement"
      aria-label={t(fr.app.creditsLabel, { n: balance })}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors',
        low ? 'border-warn/40 bg-warn-soft text-warn' : 'border-line bg-fg/5 text-fg hover:border-line-strong',
      )}
    >
      <Coins aria-hidden className="size-4" />
      {t(balance === 1 ? fr.app.creditsOne : fr.app.credits, { n: balance })}
      {low && <span className="sr-only">({fr.app.creditsLow})</span>}
    </Link>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

export function TopBar({ name, email, balance }: { name: string; email: string | null; balance: number }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href="/app" aria-label="Storybloc, mes vidéos" className="md:hidden">
          <Logo gradientId="sb-g-top" />
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <CreditBadge balance={balance} />
          <ThemeToggle />
          <DropdownMenu.Root>
            <DropdownMenu.Trigger
              aria-label={`${initials(name)}, ${fr.app.account.toLowerCase()}`}
              className="inline-flex size-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,rgb(var(--teal)),rgb(var(--accent)))] text-xs font-bold text-white"
            >
              {initials(name)}
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 min-w-56 rounded-xl border border-line bg-raised p-1.5 text-sm shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
              >
                <div className="px-2.5 py-2">
                  <p className="font-semibold">{name}</p>
                  {email && <p className="truncate text-xs text-muted">{email}</p>}
                </div>
                <DropdownMenu.Separator className="my-1 h-px bg-line" />
                <form action="/auth/deconnexion" method="post">
                  <DropdownMenu.Item asChild>
                    <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none data-[highlighted]:bg-fg/5">
                      <LogOut aria-hidden className="size-4" /> {fr.app.logout}
                    </button>
                  </DropdownMenu.Item>
                </form>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
    </header>
  );
}
