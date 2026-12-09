import { cn } from '@/lib/utils';

/**
 * Le logo, en un seul endroit.
 *
 * Le symbole est DESSINÉ ici, pas chargé depuis un fichier, et c'est un choix
 * délibéré : un SVG chargé en <img> est un document isolé, que ni
 * `currentColor` ni les variables CSS de la page n'atteignent. Or le cube
 * fourni est cerné de noir — tel quel, son contour et ses traits de faces
 * disparaîtraient sur la landing, qui est noire. Dessiné ici, le contour suit
 * la couleur du texte : noir sur le blanc de l'app, blanc sur le noir de la
 * landing. L'orange, lui, est écrit en dur : il tient sur les deux fonds.
 *
 * Déposer `logo.svg` ou `logo-mark.svg` dans public/brand/ remplace quand même
 * tout (voir next.config.ts et public/brand/README.md) — mais le fichier
 * déposé devra alors régler lui-même la question du contour sur fond noir.
 */
const LOGO_FICHIER = process.env.NEXT_PUBLIC_LOGO || null;
const MARQUE_FICHIER = process.env.NEXT_PUBLIC_LOGO_MARK || null;

/**
 * Le favicon. Un fichier, pas un dessin : le navigateur le charge seul, et
 * n'a pas de page autour pour lui donner une couleur de texte. Le fichier
 * porte donc sa propre règle `prefers-color-scheme`.
 */
export const FAVICON_SRC = MARQUE_FICHIER ?? '/brand/logo-mark-defaut.svg';

/** L'orange de la marque, relevé sur le logo fourni (#FD6908), aligné sur le
 *  jeton `--accent` du système (#FF6B1A) pour n'avoir qu'un orange partout. */
const ORANGE = '#FF6B1A';

/**
 * Le symbole seul : barre latérale, favicon, icône d'application.
 *
 * Le cube est tracé dans un carré de 100, contour compris ; `stroke-width`
 * 4,8 reprend l'épaisseur du logo fourni (28 px pour 600). Les traits qui
 * séparent les trois faces s'arrêtent légèrement avant la silhouette, sinon
 * leurs bouts arrondis dépassent du contour.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn('size-7', className)}>
      <g fill="none" stroke="currentColor" strokeWidth="4.8" strokeLinejoin="round" strokeLinecap="round">
        <path
          fill={ORANGE}
          d="M9.85,34.00Q10.00,27.00 16.42,24.20L42.58,12.80Q49.00,10.00 55.39,12.85L84.61,25.85Q91.00,28.70 91.00,35.70L91.00,61.70Q91.00,68.70 84.64,71.63L61.36,82.37Q55.00,85.30 48.21,83.59L15.79,75.41Q9.00,73.70 9.15,66.70Z"
        />
        <path d="M13.2,29.2 L50.5,42.4 L87.6,30.6" />
        <path d="M50.5,42.4 L54,81.6" />
      </g>
      {/* Le visage, sur la face avant. */}
      <g fill="currentColor">
        <rect x="17" y="46.5" width="8" height="11.5" rx="4" />
        <rect x="40.5" y="48" width="8" height="11.5" rx="4" />
      </g>
      <path d="M28.5,62.5 q4.6,4.4 9,0.3" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      {/* La flèche de lecture, sur la face droite. Blanche des deux côtés :
          elle est posée sur l'orange, jamais sur le fond de la page. */}
      <path d="M65.5,49 L80.5,57.3 L65.5,67.8 Z" fill="#fff" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Le logo complet : symbole + mot-symbole. */
export function Logo({ className }: { className?: string }) {
  if (LOGO_FICHIER) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={LOGO_FICHIER} alt="Storybloc" className={cn('h-8 w-auto', className)} />;
  }
  return (
    <span className={cn('inline-flex items-center gap-2 text-[17px] font-bold tracking-tight text-fg', className)}>
      <LogoMark />
      Storybloc
    </span>
  );
}
