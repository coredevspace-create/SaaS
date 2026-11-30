'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { EXAMPLE_VIDEO, GALLERY } from '@/lib/demo-data';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

type Item = (typeof GALLERY)[number];

const canHover = () => window.matchMedia('(hover: hover)').matches;

/**
 * Carte 9:16. Desktop : lecture au survol. Mobile : lecture au toucher.
 * La vidéo n'est chargée qu'à la première lecture (preload="none").
 */
function GalleryCard({ item }: { item: Item }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);

  const play = () => {
    const v = ref.current;
    if (!v) return;
    if (v.currentTime < item.start || v.currentTime >= item.end) v.currentTime = item.start;
    v.play().then(() => setActive(true)).catch(() => {});
  };
  const stop = () => {
    ref.current?.pause();
    setActive(false);
  };

  return (
    <li className="relative w-[62vw] max-w-[15rem] shrink-0 snap-start sm:w-[15rem]">
      <button
        type="button"
        className="group block w-full text-left"
        aria-pressed={active}
        onMouseEnter={() => canHover() && play()}
        onMouseLeave={() => canHover() && stop()}
        onClick={() => (active ? stop() : play())}
      >
        <div className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-line bg-surface transition-colors group-hover:border-line-strong">
          <Image src={item.poster} alt="" fill sizes="(max-width: 640px) 62vw, 240px" className="object-cover" />
          <video
            ref={ref}
            src={EXAMPLE_VIDEO.src}
            muted
            playsInline
            // Boucle sur la seule fenêtre propre du rendu, pas sur toute la vidéo.
            onTimeUpdate={(e) => {
              if (e.currentTarget.currentTime >= item.end) e.currentTarget.currentTime = item.start;
            }}
            preload="none"
            aria-hidden
            className={cn('absolute inset-0 size-full object-cover transition-opacity duration-300', active ? 'opacity-100' : 'opacity-0')}
          />
          <span
            className={cn(
              'absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-opacity',
              active && 'opacity-0',
            )}
          >
            <Play className="size-4" fill="currentColor" aria-hidden />
          </span>
        </div>
        <p className="mt-3 text-[15px] font-semibold">
          {item.label}
          <span className="sr-only"> ({active ? 'en lecture' : 'lire l’extrait'})</span>
        </p>
        <p className="text-[13px] text-muted">{item.detail}</p>
      </button>
    </li>
  );
}

export function GalleryRail() {
  return (
    <div className="relative">
      <ul
        aria-label="Exemples"
        className="mx-auto flex max-w-7xl snap-x snap-mandatory scroll-pl-4 gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:thin] sm:scroll-pl-6 sm:px-6"
      >
        {GALLERY.map((g) => (
          <GalleryCard key={g.id} item={g} />
        ))}
      </ul>
      <p className="mx-auto mt-4 max-w-3xl px-4 text-center text-xs text-subtle">
        {fr.gallery.hint} {fr.gallery.note}
      </p>
    </div>
  );
}
