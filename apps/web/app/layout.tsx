import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import '@/lib/zod-fr';
import { ZodLocale } from '@/components/zod-locale';

// Approximation : la police exacte de la référence n'est pas identifiable.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Storybloc — ton idée devient une vidéo animée', template: '%s · Storybloc' },
  description:
    "Écris une idée d'histoire, Storybloc en fait une vidéo verticale animée en 3D, narrée et sous-titrée, prête à poster en 10 minutes.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

/**
 * Le thème est posé AVANT le premier rendu, par un script inline : sans lui,
 * un utilisateur en sombre verrait un flash blanc à chaque chargement. On ne
 * lit pas de cookie côté serveur pour ne pas rendre la landing dynamique.
 */
const THEME_SCRIPT = `try{if(localStorage.getItem('sb-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ZodLocale />
        {children}
      </body>
    </html>
  );
}
