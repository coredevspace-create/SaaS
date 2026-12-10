'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { DropdownMenu } from 'radix-ui';
import { ChevronsUpDown, Coins, Infinity as InfinityIcon, LogOut, ShieldCheck } from 'lucide-react';
import { LOW_CREDITS, formatCredits, videos60For } from '@/lib/pricing';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';

/**
 * Le solde, ou « Illimité » pour le compte d'administration.
 *
 * `unlimited` n'affiche pas un faux nombre : le solde réel de l'admin est
 * zéro, et c'est très bien — la base le laisse passer sans débiter (migration
 * 20261210000001). Montrer « 0 crédit » serait faux dans l'autre sens, puisque
 * rien ne le bloque. Ce badge est de l'affichage : il n'autorise rien, et le
 * cacher n'interdirait rien non plus. La décision est dans `reserve_credits`.
 */
export function CreditBadge({
  balance,
  unlimited,
  className,
}: {
  balance: number;
  unlimited?: boolean;
  className?: string;
}) {
  const low = !unlimited && balance < LOW_CREDITS;
  const Icone = unlimited ? InfinityIcon : Coins;
  // L'équivalent concret ne tient pas dans la pastille : il est porté par le
  // libellé accessible et par l'infobulle.
  const label = unlimited
    ? fr.app.creditsUnlimitedLabel
    : t(fr.app.creditsLabel, { n: formatCredits(balance), v: videos60For(balance) });
  return (
    <Link
      href="/app/abonnement"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors',
        low ? 'border-warn/40 bg-warn-soft text-warn' : 'border-line bg-fg/4 text-fg hover:border-line-strong',
        className,
      )}
    >
      <Icone aria-hidden className="size-4" />
      {unlimited
        ? fr.app.creditsUnlimited
        : t(balance === 1 ? fr.app.creditsOne : fr.app.credits, { n: formatCredits(balance) })}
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

function Avatar({ etiquette, className }: { etiquette: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,rgb(var(--brand-from)),rgb(var(--brand-to)))] text-xs font-bold text-on-accent',
        className,
      )}
    >
      {initials(etiquette)}
    </span>
  );
}

/**
 * Le menu du compte, et la déconnexion.
 *
 * Le formulaire de déconnexion est monté ICI, hors du Portal du menu : il doit
 * rester attaché au document au moment où le navigateur exécute l'envoi. La
 * déconnexion reste un POST serveur (route /auth/deconnexion) qui appelle
 * signOut() avec le client serveur, efface les cookies de session puis renvoie
 * un 303 vers /.
 */
function MenuCompte({
  name,
  email,
  isAdmin,
  children,
}: {
  name: string | null;
  email: string | null;
  isAdmin?: boolean;
  children: React.ReactNode;
}) {
  const logout = useRef<HTMLFormElement>(null);
  const etiquette = name ?? email ?? fr.app.account;

  return (
    <>
      <form ref={logout} action="/auth/deconnexion" method="post" hidden />
      <DropdownMenu.Root>
        {children}
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 min-w-56 rounded-xl border border-line bg-raised p-1.5 text-sm shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
          >
            <div className="px-2.5 py-2">
              <p className="truncate font-semibold">{etiquette}</p>
              {email && email !== etiquette && <p className="truncate text-xs text-muted">{email}</p>}
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-line" />
            {/* L'administration est ici sur téléphone : la barre d'onglets du
                bas est pleine. Sur grand écran, elle est dans la barre
                latérale, d'où le md:hidden. */}
            {isAdmin && (
              <DropdownMenu.Item asChild className="md:hidden">
                <Link
                  href="/admin"
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none data-[highlighted]:bg-fg/5"
                >
                  <ShieldCheck aria-hidden className="size-4" /> {fr.app.nav.admin}
                </Link>
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item
              /* Pas de <form> ni de <button type="submit"> ICI : le menu vit
                 dans un Portal, et Radix le ferme pendant la phase de
                 propagation du clic. Le formulaire quittait donc le document
                 AVANT que le navigateur n'exécute l'action par défaut, qui
                 était annulée en silence (« Form submission canceled because
                 the form is not connected »). La déconnexion ne partait
                 jamais, au clic comme au tap. On déclenche donc nous-mêmes
                 l'envoi du formulaire resté monté. preventDefault() empêche
                 Radix de refermer le menu avant que la navigation ne démarre.
                 onSelect couvre le clic, le tap et le clavier. */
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
    </>
  );
}

/** En-tête de téléphone : l'avatar seul ouvre le menu. */
export function AccountMenu({ name, email, isAdmin }: { name: string | null; email: string | null; isAdmin?: boolean }) {
  const etiquette = name ?? email ?? fr.app.account;
  return (
    <MenuCompte name={name} email={email} isAdmin={isAdmin}>
      <DropdownMenu.Trigger aria-label={`${initials(etiquette)}, ${fr.app.account.toLowerCase()}`} className="rounded-full">
        <Avatar etiquette={etiquette} />
      </DropdownMenu.Trigger>
    </MenuCompte>
  );
}

/** Bas de la barre latérale : le solde, puis le compte en pleine largeur. */
export function SidebarFooter({
  name,
  email,
  balance,
  isAdmin,
}: {
  name: string | null;
  email: string | null;
  balance: number;
  isAdmin?: boolean;
}) {
  const etiquette = name ?? email ?? fr.app.account;
  return (
    <div className="mt-auto space-y-2 pt-4">
      <CreditBadge balance={balance} unlimited={isAdmin} className="w-full justify-center" />
      <MenuCompte name={name} email={email} isAdmin={isAdmin}>
        <DropdownMenu.Trigger className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-fg/4">
          <Avatar etiquette={etiquette} className="size-8" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{etiquette}</span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted" />
        </DropdownMenu.Trigger>
      </MenuCompte>
    </div>
  );
}
