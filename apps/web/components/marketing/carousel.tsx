'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { BoutonSon } from '@/components/ui/bouton-son';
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

/* ---------------------------------------------------------------------------
 * Boucle
 *
 * La rangée est rendue TROIS FOIS et on vit dans l'exemplaire du milieu. Dès
 * que la carte active sort de cet exemplaire, on déplace le défilement d'une
 * longueur d'exemplaire, d'un coup et sans animation : la disposition à
 * l'écran est rigoureusement la même avant et après, donc le saut ne se voit
 * pas, et il reste toujours une rangée entière de marge de chaque côté.
 *
 * Trois exemplaires et pas deux : à deux, le saut tombe au moment où la
 * dernière carte est encore à l'écran.
 * ------------------------------------------------------------------------- */
const COPIES = 3;
/** En dessous, la boucle n'a rien à cacher : la rangée tient à l'écran. */
const MIN_POUR_BOUCLER = 3;

/* ---------------------------------------------------------------------------
 * Relief
 *
 * Les cartes voisines partent en arrière ET pivotent vers le centre : c'est le
 * même angle que les maquettes de trois quarts, sauf qu'ici c'est le vrai
 * cadre qui tourne, avec sa vidéo dedans. Une photo en perspective, elle, ne
 * saurait pas suivre la lecture.
 *
 * La perspective est posée sur CHAQUE carte et non sur le rail : sur un
 * conteneur qui défile, le point de fuite se déplace avec le contenu et les
 * cartes se déforment en glissant.
 * ------------------------------------------------------------------------- */
const CRAN_MAX = 2;
const ANGLE = 15;      // degrés par cran
const RECUL = 70;      // px par cran
const RAPPROCHE = 5;   // % de rattrapage, sinon le recul creuse les espaces
const OPACITE = [1, 0.74, 0.4];

function pose(d: number): React.CSSProperties {
  const cran = Math.min(Math.abs(d), CRAN_MAX);
  const s = Math.sign(d);
  return {
    transform: [
      'perspective(1300px)',
      `translateX(${-s * cran * RAPPROCHE}%)`,
      `translateZ(${-cran * RECUL}px)`,
      `rotateY(${s * cran * ANGLE}deg)`,
      `scale(${1 - cran * 0.05})`,
    ].join(' '),
    opacity: OPACITE[cran],
  };
}

/**
 * Le carrousel « hors champ ».
 *
 * La rangée déborde des deux côtés de l'écran : le téléphone central est net,
 * de face et à pleine taille, ses voisins reculent en biais, et les bords sont
 * mangés par un masque en dégradé. Comme la rangée boucle, il n'y a jamais de
 * fin visible — l'impression recherchée est qu'il y en a beaucoup d'autres.
 *
 * Ce que la mécanique doit tenir, dans l'ordre d'importance :
 *   · le doigt et le trackpad font foi — tout passe par le défilement natif
 *     avec `scroll-snap`, les flèches ne font que le piloter ;
 *   · une seule vidéo joue, celle du centre ;
 *   · le son reste coupé tant que personne ne l'a demandé ;
 *   · rien ne joue tant que la section n'est pas à l'écran, ni si la personne
 *     a demandé moins d'animations.
 *
 * Le centre est calculé à partir de `scrollLeft` plutôt qu'avec un
 * IntersectionObserver : il faut l'élément le PLUS PROCHE du centre, pas ceux
 * qui sont visibles — à trois cartes à l'écran, ils le sont tous les trois.
 */
export function Carousel({ cartes, checked, hint }: { cartes: Carte[]; checked: string | null; hint: string }) {
  const rail = useRef<HTMLUListElement>(null);
  const periode = useRef(0);
  /* Le minuteur d'arrêt du défilement, en ref et pas en variable locale :
     `allerA` doit pouvoir l'annuler. Sinon un saut de boucle dû à un
     défilement précédent peut tomber pendant l'animation que `allerA` vient
     de lancer, et la couper net au milieu d'une carte. */
  const repos = useRef(0);
  const n = cartes.length;
  const boucle = n >= MIN_POUR_BOUCLER;
  const items = boucle ? Array.from({ length: COPIES * n }, (_, i) => cartes[i % n]!) : cartes;

  /* 0 au premier rendu, et pas la carte de départ : tant que l'effet n'a pas
     déplacé le rail, `scrollLeft` vaut 0 — c'est-à-dire que la carte 0 EST au
     centre. Annoncer une autre carte active ferait pivoter le rail le temps
     d'une image. */
  const [actif, setActif] = useState(0);
  const [visible, setVisible] = useState(false);
  const [son, setSon] = useState(false);
  const [bornes, setBornes] = useState({ debut: true, fin: false });

  const sonRefuse = useCallback(() => setSon(false), []);

  /* Quelle carte est au centre, lue dans le DOM et SANS passer par l'état.
     C'est la seule source de vérité pour agir : `actif` est un état React, il
     peut avoir une image de retard — et après un saut de boucle, « une image
     de retard » veut dire « un exemplaire entier de retard ». */
  const centreActuel = useCallback(() => {
    const el = rail.current;
    if (!el) return 0;
    const enfants = [...el.children] as HTMLElement[];
    if (boucle && enfants[n] && enfants[0]) periode.current = enfants[n].offsetLeft - enfants[0].offsetLeft;

    const centre = el.scrollLeft + el.clientWidth / 2;
    let proche = 0;
    let ecart = Infinity;
    enfants.forEach((enfant, i) => {
      const d = Math.abs(enfant.offsetLeft + enfant.offsetWidth / 2 - centre);
      if (d < ecart) {
        ecart = d;
        proche = i;
      }
    });
    return proche;
  }, [boucle, n]);

  /* La même mesure, reportée dans l'état — et, hors boucle, l'arrivée aux
     extrémités. */
  const mesurer = useCallback(() => {
    const el = rail.current;
    if (!el) return 0;
    const proche = centreActuel();
    setActif(proche);
    if (!boucle) {
      // 2 px de tolérance : les navigateurs arrondissent scrollLeft.
      setBornes({
        debut: el.scrollLeft <= 2,
        fin: el.scrollLeft >= el.scrollWidth - el.clientWidth - 2,
      });
    }
    return proche;
  }, [boucle, centreActuel]);

  /* Le saut de boucle. Il ne se fait qu'une fois le défilement RETOMBÉ : une
     affectation de `scrollLeft` pendant une animation douce l'annulerait, et
     le rail s'arrêterait à mi-chemin d'une carte.
     `scroll-behavior` est neutralisé le temps de l'affectation, sinon le saut
     serait lui-même animé — et donc parfaitement visible. */
  const recentrer = useCallback(() => {
    const el = rail.current;
    const p = periode.current;
    if (!el || !boucle || !p) return;
    const i = mesurer();
    const sens = i < n ? 1 : i >= 2 * n ? -1 : 0;
    if (!sens) return;

    // Toutes les cartes changent de voisin d'un coup : sans ce gel, chacune
    // animerait son basculement vers sa nouvelle place, à l'écran.
    el.classList.add('rail-fige');
    const avant = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    el.scrollLeft += sens * p;
    el.style.scrollBehavior = avant;
    mesurer();
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('rail-fige')));
  }, [boucle, mesurer, n]);

  /* On ouvre sur la carte du MILIEU de l'exemplaire du milieu : c'est ce qui
     donne l'effet « hors champ » dès le premier regard — une carte coupée de
     chaque côté, et les deux flèches actives. Sans défilement animé : la page
     vient de se charger, personne n'a rien demandé. */
  useEffect(() => {
    const el = rail.current;
    if (!el || items.length < 2) return;
    const depart = boucle ? n + Math.floor((n - 1) / 2) : Math.floor((n - 1) / 2);
    const cible = el.children[depart] as HTMLElement | undefined;
    if (cible) el.scrollLeft = cible.offsetLeft + cible.offsetWidth / 2 - el.clientWidth / 2;
    mesurer();
  }, [boucle, items.length, mesurer, n]);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    mesurer();
    let brut = 0;
    const onScroll = () => {
      cancelAnimationFrame(brut);
      brut = requestAnimationFrame(mesurer);
      // Le défilement est « retombé » quand plus aucun événement n'arrive.
      window.clearTimeout(repos.current);
      repos.current = window.setTimeout(recentrer, 140);
      /* Filet : un lancer très appuyé peut traverser un exemplaire entier
         avant de retomber. Si on approche d'un bout du rail, on recadre tout
         de suite sans attendre l'arrêt — un saut sec vaut mieux qu'une rangée
         qui bute sur sa fin. */
      const p = periode.current;
      if (p && (el.scrollLeft < p * 0.35 || el.scrollLeft > el.scrollWidth - el.clientWidth - p * 0.35)) {
        window.clearTimeout(repos.current);
        recentrer();
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', mesurer);
    return () => {
      cancelAnimationFrame(brut);
      window.clearTimeout(repos.current);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', mesurer);
    };
  }, [mesurer, recentrer]);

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
    const cible = el?.children[Math.max(0, Math.min(items.length - 1, i))] as HTMLElement | undefined;
    if (!el || !cible) return;
    window.clearTimeout(repos.current);
    el.scrollTo({ left: cible.offsetLeft + cible.offsetWidth / 2 - el.clientWidth / 2, behavior: 'smooth' });
  };

  /* « Une carte plus loin » se compte depuis la carte RÉELLEMENT au centre,
     pas depuis `actif` : juste après un saut de boucle, l'état peut encore
     désigner la carte jumelle de l'exemplaire voisin, et le rail partirait
     d'un bloc à l'autre bout. */
  const avancer = (pas: number) => allerA(centreActuel() + pas);

  const clavier = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    avancer(e.key === 'ArrowRight' ? 1 : -1);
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
            'flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth py-6',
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
          {items.map((c, i) => {
            const centre = i === actif;
            return (
              <li
                key={`${c.id}-${i}`}
                style={pose(i - actif)}
                className="w-[15.5rem] shrink-0 snap-center transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(.22,.9,.3,1)]"
              >
                <PhoneFrame>
                  <ExampleMedia
                    poster={c.poster}
                    preview={c.preview}
                    title={c.title}
                    actif={visible && centre}
                    son={son}
                    onSonRefuse={sonRefuse}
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

                  {/* Le son, en haut de l'écran, sous l'îlot de la caméra.
                      Sur une carte qui n'est pas au centre, le bouton l'y
                      amène d'abord : c'est elle qu'on veut entendre. */}
                  {c.preview && (
                    <BoutonSon
                      son={son && centre}
                      tabIndex={centre ? 0 : -1}
                      onClick={() => {
                        if (!centre) {
                          allerA(i);
                          setSon(true);
                        } else {
                          setSon(!son);
                        }
                      }}
                      className="top-[34px] right-2.5"
                    />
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
                    tabIndex={centre ? 0 : -1}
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
            );
          })}
        </ul>

        {/* Quand la rangée boucle, les deux flèches restent actives : il y a
            toujours une suite. Sans boucle, celle de l'extrémité atteinte
            s'efface — une flèche morte mentirait sur ce qu'il reste. */}
        <Fleche cote="gauche" visible={boucle || !bornes.debut} onClick={() => avancer(-1)} />
        <Fleche cote="droite" visible={boucle || !bornes.fin} onClick={() => avancer(1)} />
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
