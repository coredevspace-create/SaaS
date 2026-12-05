import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';

/**
 * Logo : le chemin du fichier déposé, ou une chaîne vide s'il n'y en a pas —
 * auquel cas `<Logo>` affiche le dessin inline.
 *
 * Le constat est fait ICI, au build, et non dans le composant : `<Logo>` est
 * rendu dans des composants client (l'en-tête de la landing), où `node:fs`
 * n'existe pas. `env` inline la valeur dans le bundle, serveur comme client,
 * et il n'y a donc qu'un seul endroit qui décide.
 *
 * Conséquence à connaître : déposer le fichier ne suffit pas, il faut
 * relancer un build. C'est écrit dans public/brand/README.md.
 */
const marque = (nom: string) =>
  existsSync(join(process.cwd(), 'public', 'brand', nom)) ? `/brand/${nom}` : '';

const config: NextConfig = {
  // Le paquet partagé est publié en TypeScript source (schémas Zod du pipeline).
  transpilePackages: ['@storybloc/shared'],
  poweredByHeader: false,
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_LOGO: marque('logo.svg'),
    NEXT_PUBLIC_LOGO_MARK: marque('logo-mark.svg'),
  },
};

export default config;
