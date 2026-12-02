'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Affiche + aperçu vidéo d'une carte.
 *
 * L'aperçu dure 8 secondes et n'est chargé qu'à la première lecture
 * (`preload="none"`) : la page d'accueil ne télécharge que l'affiche, soit
 * une quarantaine de kilo-octets par carte. La vidéo entière s'ouvre sur
 * TikTok via le bouton situé sous le téléphone.
 */
export function ExampleMedia({ poster, preview, title }: {
  poster: string | null;
  preview: string | null;
  title: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  // Au pointeur fin seulement : sur mobile, `hover` se déclenche au toucher
  // et l'aperçu resterait collé après le tap.
  const fine = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const play = () => {
    const v = video.current;
    if (!v) return;
    v.play().then(() => setPlaying(true)).catch(() => { /* lecture refusée : l'affiche reste */ });
  };
  const stop = () => {
    const v = video.current;
    if (!v) return;
    v.pause();
    v.currentTime = 0;
    setPlaying(false);
  };

  return (
    <button
      type="button"
      className="absolute inset-0 block cursor-pointer"
      aria-label={playing ? `Arrêter l’aperçu de ${title}` : `Lancer l’aperçu de ${title}`}
      aria-pressed={playing}
      onMouseEnter={() => fine() && play()}
      onMouseLeave={() => fine() && stop()}
      onClick={() => (playing ? stop() : play())}
    >
      {poster ? (
        <Image src={poster} alt="" fill sizes="(max-width: 640px) 76vw, 272px" className="object-cover" />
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
          className={cn('absolute inset-0 size-full object-cover transition-opacity duration-300', playing ? 'opacity-100' : 'opacity-0')}
        />
      )}

      {/* Pastille de lecture : disparaît pendant l'aperçu. */}
      {preview && (
        <span
          aria-hidden
          className={cn(
            'absolute top-1/2 left-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-opacity',
            playing && 'opacity-0',
          )}
        >
          <Play className="size-5 translate-x-[1px]" fill="currentColor" />
        </span>
      )}
    </button>
  );
}
