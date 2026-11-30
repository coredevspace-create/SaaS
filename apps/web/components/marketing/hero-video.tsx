'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/**
 * Vidéo d'exemple du hero : muette, en boucle, `playsInline`.
 *
 * `preload="none"` + affiche : rien n'est téléchargé avant que la vidéo soit
 * visible et que le navigateur soit au repos, pour ne pas peser sur le premier
 * affichage (Lighthouse). Si l'utilisateur a demandé moins d'animations, elle
 * ne démarre pas seule : un bouton lecture est proposé.
 */
export function HeroVideo({ src, poster, label, autoplay }: { src: string; poster: string; label: string; autoplay: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!autoplay || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          const start = () => v.play().then(() => setPlaying(true)).catch(() => {});
          if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 2500 });
          else setTimeout(start, 1200);
        } else {
          v.pause();
          setPlaying(false);
        }
      },
      { threshold: 0.3 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [autoplay]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().then(() => setPlaying(true)).catch(() => {});
    else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <>
      {/* L'affiche est une vraie image prioritaire (préchargée, optimisée) :
          c'est l'élément LCP du hero sur mobile. La vidéo la recouvre seulement
          une fois lancée. */}
      <Image src={poster} alt="" fill loading="eager" fetchPriority="high" sizes="(max-width: 640px) 272px, 304px" className="object-cover" />
      <video
        ref={ref}
        className={playing || autoplay ? 'absolute inset-0 size-full object-cover' : 'absolute inset-0 size-full object-cover opacity-0'}
        src={src}
        muted={autoplay}
        loop={autoplay}
        onEnded={() => setPlaying(false)}
        playsInline
        preload="none"
        aria-label={label}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Mettre la vidéo en pause' : 'Lire la vidéo'}
        className={
          autoplay
            ? 'absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-opacity hover:bg-black/70'
            : playing
              ? 'absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur'
              : 'absolute top-1/2 left-1/2 inline-flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-transform hover:scale-105'
        }
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className={autoplay ? 'size-4' : 'size-6 translate-x-0.5'} fill="currentColor" aria-hidden />}
      </button>
    </>
  );
}
