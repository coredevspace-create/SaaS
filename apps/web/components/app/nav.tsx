'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CreditCard, LayoutGrid, Plus, ShieldCheck, Users } from 'lucide-react';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: '/app', label: fr.app.nav.videos, short: 'Vidéos', icon: LayoutGrid, exact: true },
  { href: '/app/nouvelle', label: fr.app.nav.create, short: 'Créer', icon: Plus },
  { href: '/app/personnages', label: fr.app.nav.characters, short: 'Persos', icon: Users },
  { href: '/app/abonnement', label: fr.app.nav.billing, short: 'Crédits', icon: CreditCard },
];
const ADMIN = { href: '/admin', label: fr.app.nav.admin, short: 'Admin', icon: ShieldCheck };

function useActive() {
  const path = usePathname();
  return (href: string, exact?: boolean) =>
    exact ? path === href || path.startsWith('/app/projets') : path === href || path.startsWith(href + '/');
}

/** Barre latérale d'icônes (desktop) : carrés arrondis, l'actif en accent plein. */
export function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const active = useActive();
  const items = isAdmin ? [...ITEMS, ADMIN] : ITEMS;
  return (
    <nav aria-label={fr.app.nav.main} className="hidden md:block">
      <ul className="flex flex-col items-center gap-2">
        {items.map(({ href, label, icon: Icon, ...rest }) => {
          const on = active(href, 'exact' in rest);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? 'page' : undefined}
                title={label}
                className={cn(
                  'group relative flex size-11 items-center justify-center rounded-xl border transition-colors',
                  on ? 'border-accent bg-accent text-on-accent shadow-accent' : 'border-line bg-raised text-fg/70 hover:border-line-strong hover:text-fg',
                )}
              >
                <Icon aria-hidden className="size-5" />
                <span className="sr-only">{label}</span>
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-full ml-3 rounded-lg bg-fg px-2 py-1 text-xs font-semibold whitespace-nowrap text-bg opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Barre d'onglets en bas (mobile). */
export function TabBar({ isAdmin }: { isAdmin: boolean }) {
  const active = useActive();
  const items = isAdmin ? [...ITEMS, ADMIN] : ITEMS;
  return (
    <nav aria-label={fr.app.nav.main} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-lg">
        {items.map(({ href, short, icon: Icon, ...rest }) => {
          const on = active(href, 'exact' in rest);
          const create = href === '/app/nouvelle';
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on ? 'page' : undefined} className="flex flex-col items-center gap-1 py-2 text-[10.5px] font-semibold">
                <span
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl transition-colors',
                    on ? 'bg-accent text-on-accent' : create ? 'bg-accent-soft text-accent-ink' : 'text-fg/70',
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className={on ? 'text-fg' : 'text-muted'}>{short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
