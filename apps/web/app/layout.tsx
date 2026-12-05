import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { FAVICON_SRC } from '@/components/logo';

// Approximation : la police exacte de la référence n'est pas identifiable.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Storybloc — ton idée devient une vidéo animée', template: '%s · Storybloc' },
  // TODO(porte 1) — la mention « en 10 minutes » est retirée tant que le rendu
  // n'est pas distribué (worker local : ~13 min pour 60 s de vidéo).
  description:
    "Écris une idée d'histoire, Storybloc en fait une vidéo verticale animée en 3D, narrée et sous-titrée, prête à poster.",
  icons: { icon: [{ url: FAVICON_SRC, type: 'image/svg+xml' }], apple: FAVICON_SRC },
};

/* Le SaaS est blanc, point. La barre du navigateur suit ; les pages noires
   (landing, /start) redéclarent la leur dans leur propre layout. Il n'y a plus
   de script de thème à injecter : sans choix à restaurer, rien ne clignote. */
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={jakarta.variable}>
      <body>{children}</body>
    </html>
  );
}
