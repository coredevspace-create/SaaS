'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CreditCard, Handshake, LayoutGrid, Plus, ShieldCheck, Users } from 'lucide-react';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

export interface Entree {
  href: string;
  label: string;
  /** Libellé court de la barre d'onglets : 390 px, sous l'icône. */
  short: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  exact?: boolean;
}

const BASE: Entree[] = [
  { href: '/app', label: fr.app.nav.videos, short: 'Vidéos', icon: LayoutGrid, exact: true },
  { href: '/app/nouvelle', label: fr.app.nav.create, short: 'Créer', icon: Plus },
  { href: '/app/personnages', label: fr.app.nav.characters, short: 'Persos', icon: Users },
  { href: '/app/abonnement', label: fr.app.nav.billing, short: 'Offre', icon: CreditCard },
];

const AFFILIATION: Entree = { href: '/app/affiliation', label: fr.app.nav.affiliate, short: 'Affilié', icon: Handshake };

/**
 * Une seule entrée pour l'administration : /admin est un tableau de bord qui
 * mène à la prospection, aux affiliés, aux rendus et au reste. Trois entrées
 * dans la barre latérale pour une section que seul le propriétaire voit, ça
 * déséquilibrait la navigation de tout le monde.
 */
const ADMIN: Entree = { href: '/admin', label: fr.app.nav.admin, short: 'Admin', icon: ShieldCheck };

/** Ce que le layout transmet : deux booléens, rien de plus. */
export interface Acces {
  isAdmin: boolean;
  /** Affilié ACCEPTÉ, pas simple candidat. */
  isAffiliate: boolean;
}

/**
 * Les entrées visibles pour cette personne.
 *
 * L'affiliation n'apparaît QUE pour un affilié déjà accepté : il en a besoin
 * pour son lien et ses commissions. Les autres n'ont plus de candidature à
 * l'écran — le recrutement se fait par la prospection, pas par un formulaire
 * ouvert à tous.
 *
 * La liste est construite ICI, dans le module client, et non dans le layout :
 * chaque entrée porte un composant d'icône, qui ne traverse pas la frontière
 * serveur → client. Le layout ne passe donc que deux booléens.
 */
function entrees({ isAdmin, isAffiliate }: Acces): Entree[] {
  return [...BASE, ...(isAffiliate ? [AFFILIATION] : []), ...(isAdmin ? [ADMIN] : [])];
}

function useActive() {
  const path = usePathname();
  return (href: string, exact?: boolean) => {
    // « Mes vidéos » reste allumé quand on est dans un projet : c'est de là
    // qu'on y est entré.
    if (href === '/app') return path === '/app' || path.startsWith('/app/projets');
    if (exact) return path === href;
    return path === href || path.startsWith(href + '/');
  };
}

/** Navigation de la barre latérale : icône + libellé, l'actif en orange pâle. */
export function SideNav(acces: Acces) {
  const active = useActive();
  const items = entrees(acces);
  return (
    <nav aria-label={fr.app.nav.main}>
      <ul className="flex flex-col gap-0.5">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const on = active(href, exact);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                  on ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-fg/4 hover:text-fg',
                )}
              >
                <Icon aria-hidden className="size-[18px] shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Barre d'onglets en bas (téléphone). Cinq entrées au maximum : à 390 px, une
 * sixième ramène chaque cible sous 60 px de large, sous le seuil confortable
 * au pouce. L'administration part donc dans le menu du compte, en haut à
 * droite — voir components/app/top-bar.tsx.
 */
export function TabBar(acces: Acces) {
  const active = useActive();
  const visibles = entrees(acces).filter((i) => i.href !== '/admin').slice(0, 5);
  return (
    <nav
      aria-label={fr.app.nav.main}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {visibles.map(({ href, short, label, icon: Icon, exact }) => {
          const on = active(href, exact);
          const create = href === '/app/nouvelle';
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={on ? 'page' : undefined}
                aria-label={label}
                className="flex flex-col items-center gap-1 py-2 text-[10.5px] font-semibold"
              >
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
