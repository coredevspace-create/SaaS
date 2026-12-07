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
 * Le son est coupé par défaut et ne s'ouvre que si la personne l'a demandé au
 * bouton. Un navigateur peut refuser une lecture sonore même après un clic
 * (onglet en arrière-plan, économie de données) : dans ce cas on repart en
 * silencieux et `onSonRefuse` prévient le carrousel, pour que le bouton
 * affiche l'état réel et non l'état espéré.
 */
export function ExampleMedia({ poster, preview, title, actif, son, onSonRefuse }: {
  poster: string | null;
  preview: string | null;
  title: string;
  /** Cette carte est au centre et la section est à l'écran. */
  actif: boolean;
  /** Le son est demandé. N'a d'effet que sur la carte active. */
  son: boolean;
  onSonRefuse: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [joue, setJoue] = useState(false);

  // L'effet ne fait que demander ; c'est la vidéo elle-même qui dit si elle
  // joue, par ses événements. Une promesse `play()` tenue ne garantit pas que
  // l'image soit là, et un `pause()` peut venir du navigateur (onglet caché,
  // économie de batterie) sans passer par ici.
  //
  // `muted` est posé sur la balise, pas en attribut JSX : React ne remet pas
  // à jour cette propriété-là de façon fiable une fois l'élément monté.
  useEffect(() => {
    const v = video.current;
    if (!v || !preview) return;
    v.muted = !(actif && son);
    if (actif) {
      v.play().catch(() => {
        // Refus : si c'était à cause du son, on retente sans. Sinon
        // l'affiche reste, ce qui est un repli correct.
        if (v.muted) return;
        v.muted = true;
        onSonRefuse();
        v.play().catch(() => {});
      });
    } else {
      v.pause();
      v.currentTime = 0;
    }
  }, [actif, son, preview, onSonRefuse]);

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
