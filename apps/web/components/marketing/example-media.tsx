'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Affiche + aperçu vidéo d'une carte du carrousel.
 *
 * La lecture n'est PAS décidée ici : le carrousel passe `actif`, et une seule
 * carte à la fois le reçoit — celle du centre. C'est ce qui garantit qu'une
 * seule vidéo joue, quel que soit le nombre de cartes à l'écran.
 *
 * `preload="none"` : la page d'accueil ne télécharge que les affiches, soit
 * une quarantaine de kilo-octets par carte. Le fichier d'aperçu n'est demandé
 * qu'au moment où sa carte arrive au centre.
 *
 * Son coupé, toujours : une vidéo qui démarre avec le son sur une page
 * d'accueil est insupportable, et les navigateurs refusent de toute façon la
 * lecture automatique sonore.
 *
 * Et de toute manière il n'y a rien à entendre : les fichiers d'aperçu de
 * public/examples/tiktok/ sont encodés SANS piste audio (voir le README de ce
 * dossier). Un bouton de son y serait un bouton mort — il a été essayé, puis
 * retiré pour cette raison. Remettre le son suppose d'abord de réencoder les
 * huit aperçus avec leur piste.
 */
export function ExampleMedia({ poster, preview, title, actif }: {
  poster: string | null;
  preview: string | null;
  title: string;
  /** Cette carte est au centre et la section est à l'écran. */
  actif: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [joue, setJoue] = useState(false);

  // L'effet ne fait que demander ; c'est la vidéo elle-même qui dit si elle
  // joue, par ses événements. Une promesse `play()` tenue ne garantit pas que
  // l'image soit là, et un `pause()` peut venir du navigateur (onglet caché,
  // économie de batterie) sans passer par ici.
  useEffect(() => {
    const v = video.current;
    if (!v || !preview) return;
    if (actif) {
      v.play().catch(() => {
        /* lecture refusée (économie de données, batterie) : l'affiche reste */
      });
    } else {
      v.pause();
      v.currentTime = 0;
    }
  }, [actif, preview]);

  return (
    <div className="absolute inset-0">
      {poster ? (
        <Image src={poster} alt={title} fill sizes="(max-width: 640px) 76vw, 248px" className="object-cover" />
      ) : (
        <span aria-hidden className="absolute inset-0 bg-[radial-gradient(130%_90%_at_50%_0%,rgb(var(--raised)),rgb(var(--bg)))]" />
      )}

      {preview && (
        <video
          ref={video}
          src={preview}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden
          onPlaying={() => setJoue(true)}
          onPause={() => setJoue(false)}
          className={cn('absolute inset-0 size-full object-cover transition-opacity duration-300', joue ? 'opacity-100' : 'opacity-0')}
        />
      )}

      {/* Pastille de lecture : le repère visuel d'une vidéo, tant qu'elle ne
          joue pas. Elle n'est plus cliquable — c'est le défilement qui décide
          de ce qui joue, et le bouton sous le téléphone qui ouvre TikTok. */}
      {preview && (
        <span
          aria-hidden
          className={cn(
            'absolute top-1/2 left-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-opacity',
            joue && 'opacity-0',
          )}
        >
          <Play className="size-5 translate-x-[1px]" fill="currentColor" />
        </span>
      )}
    </div>
  );
}
