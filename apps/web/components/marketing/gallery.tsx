import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ExternalLink, Play } from 'lucide-react';
import { ExampleMedia } from './example-media';
import { EXAMPLES, formatViews, viewsCheckedLabel, type Example } from '@/lib/marketing';
import { fr } from '@/messages/fr';

/**
 * Trois vidéos publiées, présentées dans des téléphones.
 *
 * Chaque carte porte le lien public : le visiteur vérifie lui-même le compte
 * et le nombre de vues. C'est la raison pour laquelle les chiffres affichés
 * sont des relevés datés et non des estimations — un chiffre faux serait
 * démenti par le bouton situé juste en dessous.
 */
/** Un fichier n'est référencé que s'il existe vraiment : sinon la carte
 *  dégrade proprement au lieu d'afficher une image ou une vidéo cassée. */
const asset = (path: string) => (existsSync(join(process.cwd(), 'public', path)) ? path : null);
const poster = (e: Example) => e.poster ?? asset(`/examples/tiktok/${e.id}.jpg`);
const preview = (e: Example) => asset(`/examples/tiktok/${e.id}.mp4`);

/** Glyphe TikTok, redessiné. Usage nominatif : il indique où la vidéo est
 *  publiée, à côté d'un lien vers cette même vidéo. */
function TikTokGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.84-2.48V9.78a5.72 5.72 0 1 0 4.93 5.66V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48Z" />
    </svg>
  );
}

/** Cadre de téléphone en CSS : encoche et boutons latéraux, aucune marque. */
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[16.5rem]">
      <div className="rounded-[2.4rem] border border-white/15 bg-gradient-to-b from-[#2c2c30] to-[#18181b] p-[9px] shadow-[0_28px_70px_-26px_rgb(0_0_0/0.9)]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[1.9rem] bg-[#0d0d0f]">
          {children}
          <div aria-hidden className="absolute top-2 left-1/2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
      <div aria-hidden className="absolute top-24 -right-[3px] h-14 w-[3px] rounded-r bg-white/15" />
      <div aria-hidden className="absolute top-20 -left-[3px] h-8 w-[3px] rounded-l bg-white/15" />
    </div>
  );
}

function ExampleCard({ item }: { item: Example }) {
  return (
    <li className="w-[76vw] max-w-[17rem] shrink-0 snap-start sm:w-[17rem]">
      <div className="rail-card">
        <Phone>
          <ExampleMedia poster={poster(item)} preview={preview(item)} title={item.title} />
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35" />

          {/* Haut : la plateforme où la vidéo est publiée. */}
          <span className="pointer-events-none absolute top-[34px] left-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white uppercase backdrop-blur">
            <TikTokGlyph className="size-3" /> TikTok
          </span>

          {/* Bas : titre, compte, et le nombre de vues relevé. */}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5">
            <span className="block text-[14px] leading-tight font-semibold text-white">{item.title}</span>
            <span className="mt-1 flex items-center justify-between gap-2 text-[12.5px] text-white/75">
              <span>@{item.handle}</span>
              {typeof item.views === 'number' && item.views > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Play aria-hidden className="size-3" fill="currentColor" />
                  {formatViews(item.views)}
                </span>
              )}
            </span>
          </span>
        </Phone>
      </div>

      {/* Le lien est un vrai bouton sous le téléphone : la cible tactile est
          nette, et la vidéo s'ouvre sans quitter la page. */}
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        /* `relative` n'est pas décoratif : le <span class="sr-only"> ci-dessous
           est en position:absolute. Sans ancêtre positionné, il se cale sur un
           ancêtre lointain — donc HORS du rail, qui est en position:static et
           ne clippe donc pas les éléments absolus malgré son overflow-x:auto.
           Résultat : 339 px de défilement horizontal fantôme sur toute la
           page, dans une zone parfaitement vide. */
        className="relative mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 text-[13.5px] font-semibold transition-colors hover:border-line-strong hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
      >
        <TikTokGlyph className="size-3.5" />
        Voir la vidéo sur TikTok
        <ExternalLink aria-hidden className="size-3.5 opacity-60" />
        <span className="sr-only"> ({item.title}, nouvel onglet)</span>
      </a>
    </li>
  );
}

export function GalleryRail() {
  const checked = viewsCheckedLabel();
  return (
    <div className="relative">
      {/* justify-center seulement là où les trois téléphones tiennent : sur
          mobile, centrer un contenu plus large que l'écran le fait déborder
          des DEUX côtés, et la partie gauche devient inatteignable. */}
      <ul aria-label="Vidéos publiées" className="rail mx-auto max-w-5xl px-4 sm:px-6 lg:justify-center">
        {EXAMPLES.map((e) => (
          <ExampleCard key={e.id} item={e} />
        ))}
      </ul>
      <p className="mx-auto mt-6 max-w-2xl px-4 text-center text-xs text-subtle">
        {fr.gallery.hint}
        {checked && ` Vues relevées le ${checked}.`}
      </p>
    </div>
  );
}
