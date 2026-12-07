import { cn } from '@/lib/utils';

/**
 * Châssis d'ordinateur portable : la photo de maquette fournie, détourée et
 * évidée à l'écran. La vidéo est posée DERRIÈRE l'image ; l'image la masque
 * elle-même aux bords, donc aucun rayon à faire tomber au pixel près.
 *
 * Le détourage ne se fait pas au seuil mais par démêlage de couleur — le fond
 * d'origine est rose, la machine est neutre, ce qui permet de calculer
 * l'opacité exacte de chaque pixel de bord. Un seuil laissait un liseré rose
 * sur l'arête du capot et sous la base. Méthode complète dans le README de
 * public/mockups/.
 *
 * La dalle est très légèrement trapézoïdale sur la photo (466 px de large en
 * haut, 457 en bas). On place quand même la vidéo dans un rectangle : l'écart
 * fait moins de 1 %, et l'image découpée rogne le débord. Chercher à
 * reproduire la perspective en CSS coûterait un `matrix3d` impossible à
 * régler, pour un gain invisible.
 *
 * Largeur d'affichage : la source fait 646 px de large. Au-delà, le clavier
 * devient mou. `max-w-[40rem]` est donc sa taille naturelle, et c'est la
 * valeur par défaut.
 */
const DALLE: React.CSSProperties = {
  left: '14.861%',
  top: '4.398%',
  width: '72.291%',
  height: '67.824%',
  /* Les coins de la dalle sont quasi droits sur la photo ; 6 px de rayon
     suffisent à empêcher un angle vif de pointer hors de la lunette. */
  borderRadius: '1.3% / 2.1%',
};

export function LaptopFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative mx-auto w-full max-w-[40rem]', className)}>
      {/* Flaque de lumière sous la machine : l'ombre portée de la photo est
          neutre et ne se voit pas sur une page noire, c'est donc une lueur
          chaude très faible qui pose l'objet au sol. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[10%] -bottom-4 h-14 rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(255,107,26,0.2),transparent_70%)] blur-xl"
      />

      <div className="absolute isolate overflow-hidden bg-black" style={DALLE}>
        {children}
        {/* Reflet de dalle : une diagonale très douce, pas un éclat. Elle est
            DANS la dalle, donc elle s'arrête net au bord de l'écran. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-30 bg-[linear-gradient(118deg,rgba(255,255,255,0.09)_0%,rgba(255,255,255,0.02)_26%,transparent_46%)]"
        />
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element -- maquette déjà
          détourée et compressée : l'optimiseur Next n'a rien à y gagner. */}
      <img
        src="/mockups/portable.webp"
        alt=""
        aria-hidden
        width={646}
        height={432}
        draggable={false}
        className="pointer-events-none relative z-10 block w-full select-none"
      />
    </div>
  );
}
