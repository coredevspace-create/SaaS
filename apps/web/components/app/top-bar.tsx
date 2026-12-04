'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { DropdownMenu } from 'radix-ui';
import { Coins, LogOut } from 'lucide-react';
import { ADMIN_ITEMS } from '@/components/app/nav';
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

export function TopBar({ name, email, balance, isAdmin }: { name: string | null; email: string | null; balance: number; isAdmin?: boolean }) {
  const logout = useRef<HTMLFormElement>(null);
  // Sans nom choisi, l'adresse sert d'étiquette — comme dans n'importe quelle
  // messagerie. Elle n'est pas recopiée en base pour autant.
  const etiquette = name ?? email ?? fr.app.account;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
      {/* Le formulaire de déconnexion est MONTÉ ICI, hors du Portal du menu :
          il doit rester attaché au document au moment où le navigateur exécute
          l'envoi. La déconnexion reste un POST serveur (route /auth/deconnexion)
          qui appelle signOut() avec le client serveur, efface les cookies de
          session puis renvoie un 303 vers /. */}
      <form ref={logout} action="/auth/deconnexion" method="post" hidden />
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href="/app" aria-label="Storybloc, mes vidéos" className="md:hidden">
          <Logo gradientId="sb-g-top" />
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <CreditBadge balance={balance} />
          <ThemeToggle />
          <DropdownMenu.Root>
            <DropdownMenu.Trigger
              aria-label={`${initials(etiquette)}, ${fr.app.account.toLowerCase()}`}
              className="inline-flex size-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,rgb(var(--brand-from)),rgb(var(--brand-to)))] text-xs font-bold text-on-accent"
            >
              {initials(etiquette)}
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 min-w-56 rounded-xl border border-line bg-raised p-1.5 text-sm shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
              >
                <div className="px-2.5 py-2">
                  <p className="font-semibold">{etiquette}</p>
                  {email && email !== etiquette && <p className="truncate text-xs text-muted">{email}</p>}
                </div>
                <DropdownMenu.Separator className="my-1 h-px bg-line" />
                {/* Les écrans d'administration sont ici sur téléphone : la
                    barre d'onglets du bas est pleine à cinq entrées. Sur
                    grand écran, ils sont aussi dans la barre latérale. */}
                {isAdmin &&
                  ADMIN_ITEMS.map(({ href, label, icon: Icon }) => (
                    <DropdownMenu.Item key={href} asChild className="md:hidden">
                      <Link href={href} className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none data-[highlighted]:bg-fg/5">
                        <Icon aria-hidden className="size-4" /> {label}
                      </Link>
                    </DropdownMenu.Item>
                  ))}
                <DropdownMenu.Item
                  /* Pas de <form> ni de <button type="submit"> ICI : le menu
                     vit dans un Portal, et Radix le ferme pendant la phase de
                     propagation du clic. Le formulaire quittait donc le
                     document AVANT que le navigateur n'exécute l'action par
                     défaut du clic, qui était alors annulée en silence
                     (« Form submission canceled because the form is not
                     connected »). La déconnexion ne partait jamais, au clic
                     comme au tap.

                     On déclenche donc nous-mêmes l'envoi d'un formulaire qui,
                     lui, reste monté dans l'en-tête. preventDefault() empêche
                     Radix de refermer le menu avant que la navigation ne
                     démarre. onSelect couvre le clic, le tap et le clavier. */
                  onSelect={(event) => {
                    event.preventDefault();
                    logout.current?.requestSubmit();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none data-[highlighted]:bg-fg/5"
                >
                  <LogOut aria-hidden className="size-4" /> {fr.app.logout}
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
    </header>
  );
}
