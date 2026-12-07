import { cn } from '@/lib/utils';

/**
 * Châssis d'ordinateur portable : la photo de maquette fournie, évidée à
 * l'écran. Même principe que PhoneFrame (voir ce fichier pour le détail) —
 * la vidéo est posée derrière l'image, qui la masque elle-même aux bords.
 *
 * La dalle est très légèrement trapézoïdale sur la photo (466 px de large en
 * haut, 457 en bas). On place quand même la vidéo dans un rectangle : l'écart
 * fait moins de 1 %, et l'image découpée rogne le débord. Chercher à
 * reproduire la perspective en CSS coûterait un `matrix3d` impossible à
 * régler, pour un gain invisible.
 *
 * Largeur d'affichage : la source fait 626 px de large. Au-delà, le clavier
 * devient mou. `max-w-[39rem]` (624 px) est donc la taille naturelle, et
 * c'est la valeur par défaut.
 */
const DALLE: React.CSSProperties = {
  left: '12.460%',
  top: '4.502%',
  width: '74.601%',
  height: '69.431%',
  /* Les coins de la dalle sont quasi droits sur la photo ; 6 px de rayon
     suffisent à empêcher un angle vif de pointer hors de la lunette. */
  borderRadius: '1.3% / 2.1%',
};

export function LaptopFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative mx-auto w-full max-w-[39rem]', className)}>
      {/* Flaque de lumière sous la machine : une ombre noire ne se verrait pas
          sur une page noire, c'est donc une lueur chaude très faible qui pose
          l'objet au sol. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[8%] -bottom-6 h-16 rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(255,107,26,0.22),transparent_70%)] blur-xl"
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
          détourée et compressée (26 ko) : l'optimiseur Next n'a rien à y gagner. */}
      <img
        src="/mockups/portable.webp"
        alt=""
        aria-hidden
        width={626}
        height={422}
        draggable={false}
        className="pointer-events-none relative z-10 block w-full select-none"
      />
    </div>
  );
}
