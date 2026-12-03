'use client';
import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { MacFrame } from '@/components/ui/mac-frame';
import { VSL } from '@/lib/marketing';

/**
 * Emplacement de la vidéo de présentation, posé dans un châssis façon Mac
 * (tout-en-un sur grand écran, portable ouvert sur téléphone).
 *
 * Sans `src`, il affiche un emplacement propre. Avec `src`, il lit la vidéo.
 * Le jour où la VSL existe, il suffit de renseigner VSL.src dans
 * lib/marketing.ts : rien d'autre à toucher.
 */
export function VslScreen({
  src = VSL.src,
  poster = VSL.poster,
  className = '',
}: { src?: string; poster?: string; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  return (
    <MacFrame className={`max-w-3xl ${className}`}>
      {src ? (
        <>
          <video
            ref={video}
            className="size-full object-cover"
            src={src}
            poster={poster || undefined}
            muted
            playsInline
            preload="none"
            aria-label={VSL.label}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          {!playing && (
            <button
              type="button"
              onClick={() => video.current?.play()}
              className="absolute inset-0 grid place-items-center bg-black/35 transition-colors hover:bg-black/20"
              aria-label="Lire la vidéo de présentation"
            >
              <PlayBadge />
            </button>
          )}
        </>
      ) : (
        /* Emplacement : l'interface floutée en fond, pour qu'on devine le
           produit sans promettre une vidéo qui n'existe pas encore. Opacité
           remontée depuis que la capture de l'éditeur est en thème sombre :
           à 30 %, du sombre sur du noir donnait un écran éteint. */
        <div className="absolute inset-0">
          <div
            aria-hidden
            className="absolute inset-0 scale-110 bg-cover bg-center opacity-70 blur-[14px]"
            style={{ backgroundImage: 'url(/examples/editeur-fond.jpg)' }}
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/40 to-black/70" />
          <div className="absolute inset-0 grid place-items-center gap-4 text-center">
            <div>
              <PlayBadge />
              <p className="mt-4 text-[13px] text-muted">{VSL.placeholder}</p>
            </div>
          </div>
        </div>
      )}
    </MacFrame>
  );
}

function PlayBadge() {
  return (
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-on-accent shadow-[0_10px_34px_-8px_rgb(255_107_26/0.8)]">
      <Play aria-hidden className="size-7 translate-x-[2px]" fill="currentColor" />
    </span>
  );
}
