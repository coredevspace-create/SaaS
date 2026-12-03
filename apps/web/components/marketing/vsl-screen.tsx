'use client';
import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { VSL } from '@/lib/marketing';

/**
 * Écran d'ordinateur en CSS — aucune marque, aucun logo.
 *
 * Sans `src`, il affiche un emplacement propre (dégradé sombre + icône de
 * lecture + mention). Avec `src`, il lit la vidéo. Le jour où la VSL existe,
 * il suffit de renseigner VSL.src dans lib/marketing.ts : rien d'autre à
 * toucher.
 */
export function VslScreen({
  src = VSL.src,
  poster = VSL.poster,
  className = '',
}: { src?: string; poster?: string; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  return (
    <div className={`mx-auto w-full max-w-3xl ${className}`}>
      {/* Châssis : cadre fin gris aluminium, pas de logo. */}
      <div className="rounded-[14px] border border-white/15 bg-gradient-to-b from-[#2a2a2e] to-[#171719] p-[10px] shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)]">
        <div className="relative aspect-video overflow-hidden rounded-[6px] bg-[#0d0d0f]">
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
               produit sans promettre une vidéo qui n'existe pas encore. */
            <div className="absolute inset-0">
              <div
                aria-hidden
                className="absolute inset-0 scale-110 bg-cover bg-center opacity-30 blur-[14px]"
                style={{ backgroundImage: 'url(/examples/editeur.png)' }}
              />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/55 to-black/80" />
              <div className="absolute inset-0 grid place-items-center gap-4 text-center">
                <div>
                  <PlayBadge />
                  <p className="mt-4 text-[13px] text-muted">{VSL.placeholder}</p>
                </div>
              </div>
            </div>
          )}
          {/* Reflet : un trait diagonal très doux, sans imiter un produit. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.07)_0%,transparent_42%)]" />
        </div>
      </div>

      {/* Pied : montant puis socle. */}
      <div aria-hidden className="mx-auto h-5 w-24 bg-gradient-to-b from-[#232326] to-[#19191b]" />
      <div aria-hidden className="mx-auto h-[6px] w-52 rounded-b-xl bg-gradient-to-b from-[#232326] to-[#121214] shadow-[0_14px_30px_-16px_rgb(0_0_0/0.9)]" />
    </div>
  );
}

function PlayBadge() {
  return (
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-on-accent shadow-[0_10px_34px_-8px_rgb(255_107_26/0.8)]">
      <Play aria-hidden className="size-7 translate-x-[2px]" fill="currentColor" />
    </span>
  );
}
