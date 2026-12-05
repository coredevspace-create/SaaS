import { cn } from '@/lib/utils';

/**
 * L'en-tête d'un écran : un titre, un sous-titre, et au plus une action.
 *
 * Une seule par page — c'est ce qui donne la hiérarchie. Si un écran a besoin
 * d'un deuxième bouton, il va dans la section concernée, pas ici.
 *
 * L'action reste visible sur téléphone PAR DÉFAUT : la barre d'onglets du bas
 * ne porte que la navigation, et « Créer un personnage » n'existe nulle part
 * ailleurs. Seul un écran dont l'action est déjà dans cette barre — le tableau
 * de bord et son « Nouvelle vidéo » — passe `hideActionOnMobile` : là, le
 * bouton ferait doublon et mangerait la hauteur utile.
 */
export function PageHeader({
  title,
  lead,
  action,
  hideActionOnMobile,
  className,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  action?: React.ReactNode;
  /** L'action est déjà atteignable depuis la barre d'onglets du bas. */
  hideActionOnMobile?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('mb-7 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {lead && <p className="mt-1.5 text-sm leading-relaxed text-muted">{lead}</p>}
      </div>
      {action && <div className={cn('shrink-0', hideActionOnMobile && 'hidden sm:block')}>{action}</div>}
    </div>
  );
}

/** Un titre de section, sous le titre de page. */
export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-semibold">{children}</h2>
      {action}
    </div>
  );
}
