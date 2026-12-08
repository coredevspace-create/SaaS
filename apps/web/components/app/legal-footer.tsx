import Link from 'next/link';
import { fr } from '@/messages/fr';

/**
 * Le pied de page légal de l'application.
 *
 * Il existe parce que l'article 19 de la LCEN demande un accès « facile,
 * direct et permanent » aux mentions légales — pas seulement depuis la page
 * d'accueil. Quelqu'un qui est connecté ne repasse jamais par la landing.
 *
 * Il est discret par construction : du texte de la taille d'une légende, en
 * bas de la colonne de contenu, après la marge que la barre d'onglets du bas
 * occupe déjà sur téléphone.
 */
export function LegalFooter() {
  const f = fr.footer;
  const liens = [
    ['/mentions-legales', f.legalLinks.mentions],
    ['/cgu', f.legalLinks.cgu],
    ['/cgv', f.legalLinks.cgv],
    ['/confidentialite', f.legalLinks.privacy],
  ] as const;

  return (
    <footer className="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-8 md:pb-10">
      <nav
        aria-label={f.legal}
        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-5 text-xs text-subtle"
      >
        {liens.map(([href, libelle]) => (
          <Link key={href} href={href} className="hover:text-fg">
            {libelle}
          </Link>
        ))}
        <span className="ml-auto">{f.copyright}</span>
      </nav>
    </footer>
  );
}
