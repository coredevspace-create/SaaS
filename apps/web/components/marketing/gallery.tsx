import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { ExternalLink, Play } from 'lucide-react';
import { EXAMPLES, formatViews, type Example } from '@/lib/marketing';
import { fr } from '@/messages/fr';

/**
 * Trois vidéos publiées, présentées dans des téléphones.
 *
 * Chaque carte ouvre la vidéo sur TikTok : le visiteur peut vérifier lui-même
 * le compte et le nombre de vues. C'est la raison pour laquelle on n'affiche
 * aucun chiffre tant qu'il n'a pas été relevé — un chiffre faux serait démenti
 * en un clic.
 */
const poster = (e: Example) => {
  if (e.poster) return e.poster;
  const guess = `/examples/tiktok/${e.id}.jpg`;
  return existsSync(join(process.cwd(), 'public', guess)) ? guess : null;
};

/** Cadre de téléphone, dessiné en CSS. Aucune marque, aucun logo. */
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[16.5rem]">
      <div className="rounded-[2.4rem] border border-white/15 bg-gradient-to-b from-[#2c2c30] to-[#18181b] p-[9px] shadow-[0_28px_70px_-26px_rgb(0_0_0/0.9)]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[1.9rem] bg-[#0d0d0f]">
          {children}
          {/* Encoche + bouton latéral : la silhouette suffit à lire « téléphone ». */}
          <div aria-hidden className="absolute top-2 left-1/2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
      <div aria-hidden className="absolute top-24 -right-[3px] h-14 w-[3px] rounded-r bg-white/15" />
      <div aria-hidden className="absolute top-20 -left-[3px] h-8 w-[3px] rounded-l bg-white/15" />
    </div>
  );
}

function ExampleCard({ item }: { item: Example }) {
  const src = poster(item);
  return (
    <li className="rail-card w-[76vw] max-w-[17rem] shrink-0 snap-start sm:w-[17rem]">
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="group block rounded-[2.4rem] outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Phone>
          {src ? (
            <Image src={src} alt="" fill sizes="(max-width: 640px) 76vw, 272px" className="object-cover" />
          ) : (
            <span aria-hidden className="absolute inset-0 bg-[radial-gradient(130%_90%_at_50%_0%,rgb(var(--raised)),rgb(var(--bg)))]" />
          )}
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />
          <span className="absolute inset-x-0 bottom-0 p-3.5">
            <span className="block text-[14px] leading-tight font-semibold text-white">{item.title}</span>
            <span className="mt-1 flex items-center gap-2 text-[12.5px] text-white/70">
              <span>@{item.handle}</span>
              {/* Le nombre de vues n'apparaît QUE s'il a été relevé à la main. */}
              {typeof item.views === 'number' && item.views > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Play aria-hidden className="size-3" fill="currentColor" />
                  {formatViews(item.views)}
                </span>
              )}
            </span>
          </span>
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium text-white/85 backdrop-blur transition-colors group-hover:bg-black/75">
            Voir <ExternalLink aria-hidden className="size-3" />
          </span>
        </Phone>
      </a>
    </li>
  );
}

export function GalleryRail() {
  const dated = EXAMPLES.find((e) => e.viewsCheckedOn)?.viewsCheckedOn;
  return (
    <div className="relative">
      <ul aria-label="Vidéos publiées" className="rail mx-auto max-w-5xl justify-center px-4 sm:px-6">
        {EXAMPLES.map((e) => (
          <ExampleCard key={e.id} item={e} />
        ))}
      </ul>
      <p className="mx-auto mt-6 max-w-2xl px-4 text-center text-xs text-subtle">
        {fr.gallery.hint}
        {dated && ` Vues relevées le ${dated}.`}
      </p>
    </div>
  );
}
