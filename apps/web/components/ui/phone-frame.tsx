import { cn } from '@/lib/utils';

/**
 * Cadre de téléphone : la photo de maquette fournie, évidée à l'écran.
 *
 * Le cadre n'est plus dessiné en CSS mais découpé depuis la maquette déposée
 * dans public/mockups/ (voir le README de ce dossier pour la provenance et la
 * méthode). Le fichier est transparent À DEUX ENDROITS : autour de la coque,
 * et dans la dalle. C'est ce double trou qui fait tout le travail —
 *
 *   · la vidéo est posée DERRIÈRE l'image, dans le rectangle de la dalle ;
 *   · l'image, posée par-dessus, masque elle-même les coins : pas besoin que
 *     le rayon de la vidéo tombe au pixel près sur celui de la lunette ;
 *   · l'îlot de la caméra fait partie de l'image, donc il passe devant la
 *     vidéo sans aucun calque supplémentaire.
 *
 * Les quatre pourcentages ci-dessous ne sont pas des réglages à l'œil : ils
 * sont MESURÉS sur le fichier (dalle à 16;14, 319x694 dans une image de
 * 352x721). Les recalculer si la maquette change, sinon la vidéo se décale
 * sous la lunette.
 */
const DALLE: React.CSSProperties = {
  left: '4.545%',
  top: '1.942%',
  width: '90.625%',
  height: '96.255%',
  /* Rayon intérieur de la lunette : 38 px, exprimé en pourcentage de chaque
     axe pour que les coins restent ronds quelle que soit la taille d'affichage
     (un rayon en % seul donnerait des coins ovales sur une boîte 9/19,5). */
  borderRadius: '11.91% / 5.48%',
};

export function PhoneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative mx-auto w-full max-w-[15.5rem]', className)}>
      {/* `isolate` : les surcouches de la carte (titre, pastille, bouton de
          son) ont leurs propres z-index. Sans contexte d'empilement ici, un
          z-30 passerait DEVANT l'image du cadre et déborderait sur la lunette. */}
      <div className="absolute isolate overflow-hidden bg-black" style={DALLE}>
        {children}
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element -- maquette déjà
          détourée et compressée (6 ko) : l'optimiseur Next n'a rien à y gagner
          et la même URL est partagée par toutes les cartes du rail. */}
      <img
        src="/mockups/telephone.webp"
        alt=""
        aria-hidden
        width={352}
        height={721}
        draggable={false}
        className="pointer-events-none relative z-10 block w-full select-none"
      />
    </div>
  );
}
