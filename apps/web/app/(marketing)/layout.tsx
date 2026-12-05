import type { Viewport } from 'next';
import { MarketingFooter } from '@/components/marketing/footer';
import { MarketingHeader } from '@/components/marketing/header';

/* Ces pages sont noires : la barre du navigateur doit l'être aussi, sinon le
   téléphone affiche un bandeau blanc au-dessus d'un écran noir. */
export const viewport: Viewport = { themeColor: '#0a0a0a' };

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    /* Thème sombre forcé : la landing n'offre aucune bascule. Scopé ici pour
       que l'app connectée garde la sienne. */
    <div className="theme-cinema min-h-dvh bg-bg text-fg">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent">
        Aller au contenu
      </a>
      <MarketingHeader />
      <main id="contenu">{children}</main>
      <MarketingFooter />
    </div>
  );
}
