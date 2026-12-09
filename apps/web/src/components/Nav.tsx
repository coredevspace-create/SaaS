'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { Button } from './ui';

// Logo à gauche, liens CENTRÉS, groupe de droite : c'est la disposition
// relevée sur la référence.
const LINKS = [
  { href: '#comment', label: 'Comment ça marche' },
  { href: '#exemples', label: 'Exemples' },
  { href: '#tarifs', label: 'Tarifs' },
  { href: '#faq', label: 'FAQ' },
];

export function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[var(--bg)]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Storybloc, accueil"><Logo /></Link>

        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}
               className="text-sm font-medium text-[var(--fg-soft)] transition-colors hover:text-[var(--fg)]">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login" className="text-sm font-medium text-[var(--fg-soft)] hover:text-[var(--fg)]">
            Se connecter
          </Link>
          <Button href="/login" size="md">Créer ma vidéo</Button>
        </div>

        <button
          className="grid h-10 w-10 place-items-center rounded-[8px] border border-[var(--line)] md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={open}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[var(--line)] bg-[var(--bg)] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}
                 className="rounded-[8px] px-3 py-2.5 text-[15px] font-medium text-[var(--fg)] hover:bg-black/[0.04]">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2">
            <Button href="/login" variant="outline" size="lg">Se connecter</Button>
            <Button href="/login" size="lg">Créer ma vidéo</Button>
          </div>
        </div>
      )}
    </header>
  );
}
