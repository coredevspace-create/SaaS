import '@/lib/zod-fr';
import { ZodLocale } from '@/components/zod-locale';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogoMark } from '@/components/logo';
import { SideNav, TabBar } from '@/components/app/nav';
import { PreviewBanner } from '@/components/app/preview-banner';
import { TopBar } from '@/components/app/top-bar';
import { getViewer } from '@/lib/data/viewer';

/**
 * Coquille de l'application. Le proxy a déjà écarté les visiteurs sans
 * session ; on revérifie ici (le proxy n'est qu'une première barrière) et on
 * impose l'onboarding tant que la date de naissance manque.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect('/connexion?next=/app');
  if (!viewer.birthDate) redirect('/bienvenue?next=/app');

  return (
    <div className="min-h-dvh bg-bg">
      {/* Locale française de Zod côté client : seulement là où il y a des formulaires. */}
      <ZodLocale />
      {viewer.fixture && <PreviewBanner />}
      <div className="flex">
        <aside className="sticky top-0 hidden h-dvh w-20 shrink-0 flex-col items-center gap-8 border-r border-line py-4 md:flex">
          <Link href="/app" aria-label="Storybloc, mes vidéos">
            <LogoMark className="size-9" gradientId="sb-g-side" />
          </Link>
          <SideNav isAdmin={viewer.isAdmin} />
        </aside>
        <div className="min-w-0 flex-1">
          <TopBar name={viewer.displayName} email={viewer.email} balance={viewer.balance} />
          <main id="contenu" className="px-4 pt-6 pb-28 sm:px-6 md:pb-12">
            {children}
          </main>
        </div>
      </div>
      <TabBar isAdmin={viewer.isAdmin} />
    </div>
  );
}
