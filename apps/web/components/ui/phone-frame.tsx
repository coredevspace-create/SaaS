import { cn } from '@/lib/utils';

/**
 * Cadre de téléphone façon modèle récent, en CSS pur. Aucun logo, aucune
 * marque : ce sont le rail en titane sombre, l'arête éclairée, les coins très
 * arrondis et l'îlot en pilule qui portent l'évocation.
 *
 * Dalle en 9/19,5, le format réel d'un téléphone actuel. Les vidéos sources
 * sont en 9/16 : `object-cover` les recadre donc d'environ 9 % de chaque côté,
 * exactement ce que fait un vrai téléphone quand on y regarde une vidéo
 * verticale. Les trois exemples ont leur sujet et leurs sous-titres centrés,
 * vérifié à l'image.
 */
export function PhoneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative mx-auto w-full max-w-[15.5rem]', className)}>
      {/* Rail en titane : le dégradé oblique éclaire l'arête haut-gauche et
          laisse l'arête basse dans l'ombre, comme un chanfrein poli. */}
      <div className="rounded-[2.45rem] bg-[linear-gradient(140deg,#8e9096,#3c3d41_18%,#202124_52%,#45464b_88%,#75777d)] p-[2.5px] shadow-[0_28px_64px_-24px_rgb(0_0_0/0.95)]">
        {/* Lunette noire, fine et régulière. */}
        <div className="rounded-[2.3rem] bg-[#0b0b0c] p-[5px]">
          <div className="relative aspect-[9/19.5] overflow-hidden rounded-[2rem] bg-black">
            {children}

            {/* Îlot : petit et centré. Il est au-dessus du média mais sous les
                surcouches de texte, qui sont placées plus bas dans l'écran. */}
            <span
              aria-hidden
              className="pointer-events-none absolute top-[9px] left-1/2 z-10 h-[17px] w-[23%] -translate-x-1/2 rounded-full bg-black"
            />

            {/* Reflet : une diagonale très douce en haut à gauche. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(122deg,rgba(255,255,255,0.10)_0%,rgba(255,255,255,0.03)_22%,transparent_40%)]"
            />
          </div>
        </div>
      </div>

      {/* Boutons latéraux : volume à gauche, alimentation à droite. Ils
          dépassent du rail de 2 px, pas plus — au-delà, ça fait jouet. */}
      <span aria-hidden className="absolute top-[15%] -left-[2px] h-[4.2%] w-[2.5px] rounded-l-full bg-[linear-gradient(180deg,#6d6f75,#3a3b3f)]" />
      <span aria-hidden className="absolute top-[22%] -left-[2px] h-[7%] w-[2.5px] rounded-l-full bg-[linear-gradient(180deg,#6d6f75,#3a3b3f)]" />
      <span aria-hidden className="absolute top-[31%] -left-[2px] h-[7%] w-[2.5px] rounded-l-full bg-[linear-gradient(180deg,#6d6f75,#3a3b3f)]" />
      <span aria-hidden className="absolute top-[24%] -right-[2px] h-[11%] w-[2.5px] rounded-r-full bg-[linear-gradient(180deg,#6d6f75,#3a3b3f)]" />
    </div>
  );
}
