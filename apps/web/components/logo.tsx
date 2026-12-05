import { cn } from '@/lib/utils';

/**
 * Le logo, en un seul endroit.
 *
 * Deux états, décidés au build (voir next.config.ts) :
 *   · un fichier a été déposé dans public/brand/ → il est affiché tel quel ;
 *   · sinon → le logo dessiné ci-dessous.
 *
 * Déposer `logo.svg` ou `logo-mark.svg` le remplace donc PARTOUT — landing,
 * app, page de connexion, favicon — sans toucher au code.
 *
 * Pourquoi le dessin reste inline tant qu'aucun fichier n'est déposé : un SVG
 * chargé en <img> est un document isolé. Ni `currentColor` ni les variables
 * CSS de la page ne l'atteignent — le mot « Storybloc » sortirait noir sur la
 * landing noire. Inline, il suit la couleur du texte des deux côtés.
 */
const LOGO_FICHIER = process.env.NEXT_PUBLIC_LOGO || null;
const MARQUE_FICHIER = process.env.NEXT_PUBLIC_LOGO_MARK || null;

/**
 * Le favicon. Un fichier, pas un dessin : le navigateur le charge seul.
 *
 * C'était jusqu'ici `app/icon.svg`, resté au turquoise et au cramoisi de
 * l'ancienne identité — l'onglet affichait donc encore l'ancien logo. Il est
 * désormais tiré du même dossier que le reste : déposer `logo-mark.svg`
 * change l'onglet aussi.
 */
export const FAVICON_SRC = MARQUE_FICHIER ?? '/brand/logo-mark-defaut.svg';

/** Le symbole seul : barre latérale, favicon, icône d'application. */
export function LogoMark({ className, gradientId = 'sb-g' }: { className?: string; gradientId?: string }) {
  if (MARQUE_FICHIER) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={MARQUE_FICHIER} alt="" aria-hidden className={cn('size-7', className)} />;
  }
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <defs>
        {/* Unique dans la page : si deux logos partagent l'id et que le
            premier est masqué (display:none), le second perd son dégradé. */}
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--brand-from))" />
          <stop offset="1" stopColor="rgb(var(--brand-to))" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="9" fill={`url(#${gradientId})`} />
      <rect x="8" y="9" width="16" height="15" rx="4" fill="#fff" />
      <rect x="11.5" y="14" width="2.6" height="3.6" rx="1.3" fill="#161823" />
      <rect x="17.9" y="14" width="2.6" height="3.6" rx="1.3" fill="#161823" />
      <path d="M13 20.4c1.7 1.2 4.3 1.2 6 0" stroke="#161823" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Le logo complet : symbole + mot-symbole. */
export function Logo({ className, gradientId }: { className?: string; gradientId?: string }) {
  if (LOGO_FICHIER) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={LOGO_FICHIER} alt="Storybloc" className={cn('h-8 w-auto', className)} />;
  }
  return (
    <span className={cn('inline-flex items-center gap-2 text-[17px] font-bold tracking-tight text-fg', className)}>
      <LogoMark gradientId={gradientId} />
      Storybloc
    </span>
  );
}
