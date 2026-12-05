import type { Metadata, Viewport } from 'next';
import { StartProvider } from '@/lib/start/store';

export const metadata: Metadata = {
  title: 'Créer ma vidéo · Storybloc',
  // Un parcours de conversion n'a rien à faire dans un index de recherche :
  // il n'a de sens qu'avec le contexte de la landing.
  robots: { index: false, follow: false },
};

/* Ces pages sont noires : la barre du navigateur doit l'être aussi, sinon le
   téléphone affiche un bandeau blanc au-dessus d'un écran noir. */
export const viewport: Viewport = { themeColor: '#0a0a0a' };

export default function StartLayout({ children }: { children: React.ReactNode }) {
  return (
    /* Thème sombre forcé, comme la landing. Ni en-tête ni pied de page :
       le parcours ne doit offrir aucune sortie latérale. */
    <div className="theme-cinema min-h-dvh bg-bg text-fg">
      <StartProvider>{children}</StartProvider>
    </div>
  );
}
