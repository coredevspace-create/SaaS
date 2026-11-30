'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/#exemples', label: fr.nav.examples },
  { href: '/#comment', label: fr.nav.how },
  { href: '/#tarifs', label: fr.nav.pricing },
  { href: '/#faq', label: fr.nav.faq },
];

/** Header fixe ; sa bordure basse n'apparaît qu'une fois la page défilée. */
export function MarketingHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 border-b bg-bg/95 backdrop-blur transition-colors',
        scrolled || open ? 'border-line' : 'border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Storybloc, accueil" className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Navigation principale" className="mx-auto hidden md:block">
          <ul className="flex items-center gap-7 text-sm text-fg/80">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="transition-colors hover:text-fg">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0 md:gap-3">
          <span
            title={fr.nav.language}
            className="hidden h-7 items-center rounded-lg border border-line bg-fg/5 px-2 text-xs font-semibold text-fg/80 sm:inline-flex"
          >
            <span className="sr-only">{fr.nav.language}</span>
            <span aria-hidden>FR</span>
          </span>
          <Link href="/connexion" className="hidden text-sm font-medium text-fg hover:underline sm:inline">
            {fr.nav.login}
          </Link>
          <Button asChild size="sm" className="h-9">
            <Link href="/connexion">{fr.nav.start}</Link>
          </Button>
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-lg text-fg md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? fr.nav.close : fr.nav.menu}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Navigation principale" className="border-t border-line bg-bg px-4 pb-5 md:hidden">
          <ul className="flex flex-col">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block border-b border-line py-3.5 text-[15px] font-medium">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/connexion" onClick={() => setOpen(false)} className="block py-3.5 text-[15px] font-medium">
                {fr.nav.login}
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
