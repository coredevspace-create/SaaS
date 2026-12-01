import Link from 'next/link';
import { Coins, Plus } from 'lucide-react';
import { Logo } from './Logo';
import { Button, Pill } from './ui';
import { CREDITS } from '@/lib/fixtures';

export function AppShell({ children, cta = true }: { children: React.ReactNode; cta?: boolean }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/app" aria-label="Storybloc, tableau de bord"><Logo /></Link>
          <nav className="hidden items-center gap-6 md:flex">
            <Link href="/app" className="text-sm font-medium text-[var(--fg-soft)] hover:text-[var(--fg)]">Mes vidéos</Link>
            <Link href="/app/characters" className="text-sm font-medium text-[var(--fg-soft)] hover:text-[var(--fg)]">Personnages</Link>
            <Link href="/app/billing" className="text-sm font-medium text-[var(--fg-soft)] hover:text-[var(--fg)]">Abonnement</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link href="/app/billing" aria-label={`${CREDITS.balance} crédits restants`}>
              <Pill tone="teal"><Coins size={13} /> {CREDITS.balance} crédits</Pill>
            </Link>
            {cta && <Button href="/app/new"><Plus size={16} /> <span className="hidden sm:inline">Nouvelle vidéo</span></Button>}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6">{children}</main>
      <nav className="sticky bottom-0 z-40 flex border-t border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur-md md:hidden">
        {[['/app', 'Mes vidéos'], ['/app/characters', 'Personnages'], ['/app/billing', 'Abonnement']].map(([h, l]) => (
          <Link key={h} href={h} className="flex-1 py-3 text-center text-[12.5px] font-medium text-[var(--fg-soft)]">{l}</Link>
        ))}
      </nav>
    </div>
  );
}
