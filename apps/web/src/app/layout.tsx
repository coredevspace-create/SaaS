import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

// Grotesque géométrique, proche de la police maison de la référence.
const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Storybloc · Ton idée devient une vidéo animée',
  description:
    "Transforme une idée d'histoire en vidéo verticale 3D animée, narrée et sous-titrée, prête à poster sur TikTok, Reels et Shorts.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={sans.variable}>
      <body style={{ fontFamily: 'var(--font-sans), ui-sans-serif, system-ui, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
