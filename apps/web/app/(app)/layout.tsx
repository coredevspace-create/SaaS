import '@/lib/zod-fr';
import { ZodLocale } from '@/components/zod-locale';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { SideNav, TabBar } from '@/components/app/nav';
import { AccountMenu, CreditBadge, SidebarFooter } from '@/components/app/top-bar';
import { PreviewBanner } from '@/components/app/preview-banner';
import { LegalFooter } from '@/components/app/legal-footer';
import { Toasts } from '@/components/ui/toast';
import { getAffiliate } from '@/lib/data/affiliation';
import { getViewer } from '@/lib/data/viewer';

/**
 * Coquille de l'application.
 *
 * Deux formes, une seule navigation. Sur ordinateur, une barre latérale fixe
 * porte le logo, les entrées (icône + libellé), le solde et le compte. Sur
 * téléphone, les mêmes entrées sont dans la barre d'onglets du bas, et le
 * solde et le compte dans l'en-tête — qui n'existe QUE là : sur grand écran
 * il ferait doublon avec le bas de la barre latérale.
 *
 * Le proxy a déjà écarté les visiteurs sans session ; on revérifie ici (le
 * proxy n'est qu'une première barrière) et on impose l'onboarding tant que la
 * date de naissance manque.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect('/connexion?next=/app');
  if (!viewer.birthDate) redirect('/bienvenue?next=/app');

  // L'entrée « Affiliation » n'existe que pour un affilié ACCEPTÉ. Les autres
  // n'ont pas de candidature à l'écran.
  const affilie = await getAffiliate();
  const acces = { isAdmin: viewer.isAdmin, isAffiliate: affilie?.status === 'active' };

  return (
    <Toasts>
      <div className="min-h-dvh bg-bg">
        {/* Locale française de Zod côté client : seulement là où il y a des formulaires. */}
        <ZodLocale />
        {viewer.fixture && <PreviewBanner />}

        <div className="flex">
          <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-3 py-4 md:flex">
            <Link href="/app" aria-label="Storybloc, mes vidéos" className="mb-6 px-2">
              <Logo />
            </Link>
            <SideNav {...acces} />
            {/* mt-auto : le solde et le compte sont collés en bas, quelle que
                soit la longueur de la navigation. */}
            <SidebarFooter
              name={viewer.displayName}
              email={viewer.email}
              balance={viewer.balance}
              isAdmin={viewer.isAdmin}
            />
          </aside>

          <div className="min-w-0 flex-1">
            <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur md:hidden">
              <Link href="/app" aria-label="Storybloc, mes vidéos">
                <Logo />
              </Link>
              <div className="ml-auto flex items-center gap-2">
                <CreditBadge balance={viewer.balance} unlimited={viewer.isAdmin} />
                <AccountMenu name={viewer.displayName} email={viewer.email} isAdmin={viewer.isAdmin} />
              </div>
            </header>

            <main id="contenu" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-10 sm:px-8 md:pt-10">
              {children}
            </main>

            {/* Les mentions légales doivent rester accessibles depuis
                l'application, pas seulement depuis la landing (LCEN,
                article 19 : accès « facile, direct et permanent »). */}
            <LegalFooter />
          </div>
        </div>

        <TabBar {...acces} />
      </div>
    </Toasts>
  );
}
