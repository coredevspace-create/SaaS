import { Skeleton } from '@/components/ui/skeleton';

/**
 * Le squelette d'en-tête, commun à tous les écrans.
 *
 * Il reprend les dimensions réelles de <PageHeader> : un titre de 36 px de
 * haut et un sous-titre de 16 px. Un squelette qui ne tombe pas sur la même
 * grille que l'écran final produit un saut à l'arrivée des données — c'est
 * pire que pas de squelette du tout.
 */
export function HeaderSkeleton({ lead = true }: { lead?: boolean }) {
  return (
    <div className="mb-7">
      <Skeleton className="h-9 w-64 max-w-full" />
      {lead && <Skeleton className="mt-2.5 h-4 w-80 max-w-full" />}
    </div>
  );
}

/** Enveloppe commune : annonce le chargement aux lecteurs d'écran. */
export function PageSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement…</span>
      {children}
    </div>
  );
}
