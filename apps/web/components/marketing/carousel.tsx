'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { PhoneFrame } from '@/components/ui/phone-frame';
import { ExampleMedia } from './example-media';
import { formatViews } from '@/lib/marketing';
import { cn } from '@/lib/utils';

/** Une carte du carrousel, déjà résolue côté serveur. */
export interface Carte {
  id: string;
  title: string;
  /** Compte et lien publics — absents tant que la vidéo n'a pas été reliée à
   *  sa publication. La carte montre alors l'aperçu, et rien d'autre. */
  handle?: string;
  url?: string;
  views?: number;
  poster: string | null;
  preview: string | null;
}

/** Glyphe TikTok, redessiné. Usage nominatif : il indique où la vidéo est
 *  publiée, à côté d'un lien vers cette même vidéo. */
function TikTokGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.84-2.48V9.78a5.72 5.72 0 1 0 4.93 5.66V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48Z" />
    </svg>
  );
}

/**
 * Le carrousel « hors champ ».
 *
 * La rangée déborde des deux côtés de l'écran : le téléphone central est net
 * et à pleine taille, ses voisins sont plus petits et assombris, et les bords
 * sont mangés par un masque en dégradé. L'impression recherchée est qu'il y en
 * a beaucoup d'autres, au lieu d'une rangée de trois qui s'arrête net.
 *
 * Ce que la mécanique doit tenir, dans l'ordre d'importance :
 *   · le doigt et le trackpad font foi — tout passe par le défilement natif
 *     avec `scroll-snap`, les flèches ne font que le piloter ;
 *   · une seule vidéo joue, celle du centre, son coupé ;
 *   · rien ne joue tant que la section n'est pas à l'écran, ni si la personne
 *     a demandé moins d'animations.
 *
 * Le centre est calculé à partir de `scrollLeft` plutôt qu'avec un
 * IntersectionObserver : il faut l'élément le PLUS PROCHE du centre, pas ceux
 * qui sont visibles — à trois cartes à l'écran, ils le sont tous les trois.
 */
export function Carousel({ cartes, checked, hint }: { cartes: Carte[]; checked: string | null; hint: string }) {
  const rail = useRef<HTMLUListElement>(null);
  const [actif, setActif] = useState(0);
  const [visible, setVisible] = useState(false);
  const [bornes, setBornes] = useState({ debut: true, fin: false });

  /* Quelle carte est au centre, et sommes-nous à une extrémité. */
  const mesurer = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const centre = el.scrollLeft + el.clientWidth / 2;
    let proche = 0;
    let ecart = Infinity;
    [...el.children].forEach((enfant, i) => {
      const n = enfant as HTMLElement;
      const d = Math.abs(n.offsetLeft + n.offsetWidth / 2 - centre);
      if (d < ecart) {
        ecart = d;
        proche = i;
      }
    });
    setActif(proche);
    // 2 px de tolérance : les navigateurs arrondissent scrollLeft.
    setBornes({
      debut: el.scrollLeft <= 2,
      fin: el.scrollLeft >= el.scrollWidth - el.clientWidth - 2,
    });
  }, []);

  /* On ouvre sur la carte du MILIEU, pas sur la première : c'est ce qui donne
     l'effet « hors champ » dès le premier regard — une carte coupée de chaque
     côté, et les deux flèches actives. Sans défilement animé : la page vient
     de se charger, personne n'a rien demandé. */
  useEffect(() => {
    const el = rail.current;
    if (!el || cartes.length < 2) return;
    const milieu = el.children[Math.floor((cartes.length - 1) / 2)] as HTMLElement | undefined;
    if (milieu) el.scrollLeft = milieu.offsetLeft + milieu.offsetWidth / 2 - el.clientWidth / 2;
  }, [cartes.length]);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    mesurer();
    let brut = 0;
    const onScroll = () => {
      cancelAnimationFrame(brut);
      brut = requestAnimationFrame(mesurer);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', mesurer);
    return () => {
      cancelAnimationFrame(brut);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', mesurer);
    };
  }, [mesurer]);

  /* Rien ne se lance avant que la section soit à l'écran — ni si la personne
     a demandé moins d'animations : un aperçu qui démarre seul en fait partie. */
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const obs = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.35 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const allerA = (i: number) => {
    const el = rail.current;
    const cible = el?.children[Math.max(0, Math.min(cartes.length - 1, i))] as HTMLElement | undefined;
    if (!el || !cible) return;
    el.scrollTo({ left: cible.offsetLeft + cible.offsetWidth / 2 - el.clientWidth / 2, behavior: 'smooth' });
  };

  const clavier = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    allerA(actif + (e.key === 'ArrowRight' ? 1 : -1));
  };

  return (
    <div className="relative">
      {/* Pleine largeur d'écran, même dans un conteneur centré : c'est ce qui
          permet aux cartes d'être coupées par le bord plutôt que par une
          marge. `w-screen` seul décalerait la page ; la paire
          left-1/2 / -translate-x-1/2 la recentre. */}
      <div className="relative left-1/2 w-screen -translate-x-1/2">
        <ul
          ref={rail}
          tabIndex={0}
          role="group"
          aria-label="Vidéos publiées, faire défiler avec les flèches"
          onKeyDown={clavier}
          className={cn(
            'flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth py-4',
            '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            /* Les deux bords se dissolvent dans le fond. Le masque est posé
               ici et non sur un calque au-dessus : un dégradé opaque devrait
               connaître la couleur du fond, un masque non. */
            '[mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)]',
            /* La première et la dernière carte doivent pouvoir atteindre le
               centre : sans ces marges, elles butent sur le bord du rail. */
            'px-[calc(50vw-7.75rem)]',
          )}
        >
          {cartes.map((c, i) => (
            <li
              key={c.id}
              className={cn(
                'w-[15.5rem] shrink-0 snap-center transition-[transform,opacity] duration-300',
                i === actif ? 'scale-100 opacity-100' : 'scale-[0.88] opacity-60',
              )}
            >
              <PhoneFrame>
                <ExampleMedia
                  poster={c.poster}
                  preview={c.preview}
                  title={c.title}
                  actif={visible && i === actif}
                />
                <span aria-hidden className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/80 via-transparent to-black/35" />

                {/* La pastille « TikTok » n'est posée que sur une carte qui
                    porte le lien : elle annonce où la vidéo est publiée, et
                    cette annonce doit être vérifiable d'un clic. */}
                {c.url && (
                  <span className="pointer-events-none absolute top-[34px] left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white uppercase backdrop-blur">
                    <TikTokGlyph className="size-3" /> TikTok
                  </span>
                )}

                <span className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3.5">
                  <span className="block text-[14px] leading-tight font-semibold text-white">{c.title}</span>
                  {(c.handle || (typeof c.views === 'number' && c.views > 0)) && (
                    <span className="mt-1 flex items-center justify-between gap-2 text-[12.5px] text-white/75">
                      <span>{c.handle ? `@${c.handle}` : ''}</span>
                      {typeof c.views === 'number' && c.views > 0 && (
                        <span className="font-semibold text-white">{formatViews(c.views)}</span>
                      )}
                    </span>
                  )}
                </span>
              </PhoneFrame>

              {/* Le lien est un vrai bouton sous le téléphone : la cible
                  tactile est nette, et la vidéo s'ouvre sans quitter la page.
                  `relative` n'est pas décoratif — le <span class="sr-only">
                  est en position absolue, et sans ancêtre positionné il se
                  calerait hors du rail, qui ne clippe pas les éléments
                  absolus malgré son overflow-x.

                  Sans lien, pas de bouton : un bouton inerte ou un lien vers
                  nulle part vaut moins que rien. La hauteur est conservée
                  (h-11 + mt-4) pour que les téléphones restent alignés. */}
              {c.url ? (
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  tabIndex={i === actif ? 0 : -1}
                  className="relative mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 text-[13.5px] font-semibold transition-colors hover:border-line-strong hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                >
                  <TikTokGlyph className="size-3.5" />
                  Voir la vidéo sur TikTok
                  <ExternalLink aria-hidden className="size-3.5 opacity-60" />
                  <span className="sr-only"> ({c.title}, nouvel onglet)</span>
                </a>
              ) : (
                <span aria-hidden className="mt-4 block h-11" />
              )}
            </li>
          ))}
        </ul>

        {/* Les flèches disparaissent à l'extrémité atteinte : le carrousel ne
            boucle pas, une flèche morte mentirait sur ce qu'il reste. */}
        <Fleche cote="gauche" visible={!bornes.debut} onClick={() => allerA(actif - 1)} />
        <Fleche cote="droite" visible={!bornes.fin} onClick={() => allerA(actif + 1)} />
      </div>

      <p className="mx-auto mt-6 max-w-2xl px-4 text-center text-xs text-subtle">
        {hint}
        {checked && ` Vues relevées le ${checked}.`}
      </p>
    </div>
  );
}

function Fleche({ cote, visible, onClick }: { cote: 'gauche' | 'droite'; visible: boolean; onClick: () => void }) {
  const Icone = cote === 'gauche' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={cote === 'gauche' ? 'Vidéo précédente' : 'Vidéo suivante'}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={cn(
        'absolute top-[42%] z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full',
        'border border-line-strong bg-bg/70 text-fg backdrop-blur transition-opacity hover:bg-bg',
        cote === 'gauche' ? 'left-3 sm:left-6' : 'right-3 sm:right-6',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <Icone aria-hidden className="size-5" />
    </button>
  );
}
