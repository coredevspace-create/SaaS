import { Volume2, VolumeX } from 'lucide-react';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

/**
 * Bouton son d'un lecteur vidéo, posé dans l'écran.
 *
 * Il n'a aucun état à lui : `son` doit refléter l'état RÉEL de la balise
 * <video>, pas l'intention. Un navigateur peut refuser une lecture sonore ;
 * dans ce cas l'appelant repasse `son` à faux et l'icône le dit.
 *
 * Pas de `position` ici : c'est l'appelant qui place le bouton, parce que le
 * haut de l'écran n'est pas au même endroit dans un téléphone (sous l'îlot de
 * la caméra) et dans un portable.
 */
export function BoutonSon({
  son,
  onClick,
  className,
  tabIndex,
}: {
  son: boolean;
  onClick: () => void;
  className?: string;
  tabIndex?: number;
}) {
  const Icone = son ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={tabIndex}
      aria-pressed={son}
      aria-label={son ? fr.gallery.sonCouper : fr.gallery.sonActiver}
      className={cn(
        'absolute z-30 grid size-8 place-items-center rounded-full',
        'bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/80',
        'focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
        className,
      )}
    >
      <Icone aria-hidden className="size-4" />
    </button>
  );
}
