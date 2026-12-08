'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { PhoneFrame } from '@/components/ui/phone-frame';
import { ExampleMedia } from './example-media';
import { formatViews } from '@/lib/marketing';
import { fr } from '@/messages/fr';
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
  /** L'aperçu porte une piste audio. Faux pour tous aujourd'hui. */
  audio?: boolean;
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
 * La profondeur vient de l'ÉCHELLE et de l'OPACITÉ, de rien d'autre.
 *
 * Une version précédente faisait pivoter les cartes voisines en 3D. Ça
 * déformait les cadres, penchait les textes et les rendait flous : un cadre
 * dessiné en CSS et un texte rendu par le navigateur ne survivent pas à un
 * `rotateY`. On garde donc tout le monde droit et net.
 *
 * Les quatre paliers sont les états AUX DISTANCES ENTIÈRES. Entre deux
 * d'entre eux, on interpole : pendant un geste, la distance au centre n'a
 * aucune raison d'être un nombre rond, et c'est exactement ce qui fait qu'une
 * carte grandit SOUS le doigt au lieu d'attendre le relâcher pour sauter d'un
 * cran.
 * ------------------------------------------------------------------------- */
const RANGS = [
  { echelle: 1, opacite: 1 },
  { echelle: 0.86, opacite: 0.55 },
  { echelle: 0.74, opacite: 0.25 },
  { echelle: 0.7, opacite: 0 },
];

/** Pas entre deux cartes, en % de la largeur d'une carte.
 *
 *  Exprimé en pourcentage et non en pixels : dans un `translateX`, un
 *  pourcentage se mesure sur la largeur PROPRE de l'élément, avant mise à
 *  l'échelle. L'espacement reste donc régulier sans la moindre mesure en
 *  JavaScript, et il suit tout seul la carte qui rétrécit sur téléphone. */
const PAS = 93;

/** Largeur d'une carte. C'est la carte qui la fixe, pas `PhoneFrame` (d'où le
 *  `max-w-none` passé au cadre) : sur téléphone on veut 70 % de la largeur
 *  utile, au-dessus la taille naturelle du cadre. */
const LARGEUR = 'w-[70vw] max-w-[17rem] sm:w-[15.5rem] sm:max-w-[15.5rem]';

/** Largeur de repli, le temps qu'une carte soit mesurable. */
const LARGEUR_REPLI = 248;

/**
 * L'état d'une carte à la distance `d` du centre — `d` peut être
 * fractionnaire.
 *
 * `net` vaut 1 au centre et tombe à 0 dès la première voisine : c'est lui qui
 * pilote l'opacité du titre, du compte, des vues et du halo. Ils s'effacent
 * donc progressivement pendant le geste, au lieu de disparaître d'un coup à
 * l'arrivée.
 */
function etat(d: number) {
  const k = Math.abs(d);
  const i = Math.min(Math.floor(k), RANGS.length - 1);
  const j = Math.min(i + 1, RANGS.length - 1);
  const f = Math.min(Math.max(k - i, 0), 1);
  const a = RANGS[i]!;
  const b = RANGS[j]!;
  return {
    echelle: a.echelle + (b.echelle - a.echelle) * f,
    opacite: a.opacite + (b.opacite - a.opacite) * f,
    net: Math.max(0, 1 - k),
  };
}

const transformDe = (d: number, echelle: number) =>
  `translateX(calc(-50% + ${(d * PAS).toFixed(3)}%)) scale(${echelle.toFixed(4)})`;

/** Projection de l'élan au relâcher, en millisecondes de vitesse conservée.
 *  Plus c'est haut, plus un geste bref « lance » loin. 150 ms donne un
 *  carrousel qui répond à une chiquenaude sans s'emballer. */
const ELAN = 150;

/** Un geste franc mais court doit quand même changer de vidéo. En dessous
 *  d'un huitième de carte parcouru, élan compris, on considère que la
 *  personne a seulement effleuré l'écran. */
const SEUIL = 0.12;

/** Déplacement à partir duquel on considère que c'est un glissement et plus
 *  un clic, en pixels. */
const SEUIL_GLISSE = 6;

/**
 * Le carrousel des vidéos publiées.
 *
 * Il n'y a pas de conteneur à défilement natif : les cartes sont posées en
 * absolu et déplacées par `transform`. C'est ce qui permet à la fois
 *
 *   · la rangée sans fin — la distance au centre est calculée MODULO le
 *     nombre de vidéos, donc après la dernière revient la première, sans
 *     duplication du contenu ni saut de `scrollLeft` à rattraper ;
 *   · l'absence de barre de défilement horizontale : un élément en absolu qui
 *     dépasse n'allonge pas la page, il est simplement rogné par la section.
 *
 * Pendant un geste, les cartes sont déplacées DIRECTEMENT dans le DOM, hors
 * de React, au plus une fois par image d'écran. Un rendu React par mouvement
 * de doigt ne tient pas soixante images par seconde, et ça se voit tout de
 * suite : la rangée accroche. React ne reprend la main qu'au relâcher, quand
 * l'index change pour de bon.
 *
 * Ce que la mécanique doit tenir, dans l'ordre d'importance :
 *   · une seule vidéo joue, celle du centre, son coupé ;
 *   · le doigt, le trackpad, les flèches, les points et un clic sur une carte
 *     mènent tous au même endroit : `aller()` ;
 *   · rien ne joue tant que la section n'est pas à l'écran, ni si la personne
 *     a demandé moins d'animations.
 */
export function Carousel({ cartes, checked, hint }: { cartes: Carte[]; checked: string | null; hint: string }) {
  const rangee = useRef<HTMLUListElement>(null);
  const elements = useRef<(HTMLLIElement | null)[]>([]);
  const n = cartes.length;

  const [actif, setActif] = useState(0);
  const [visible, setVisible] = useState(false);
  const [son, setSon] = useState(false);

  const courant = cartes[actif];
  const sonDispo = Boolean(courant?.audio && courant?.preview);

  /** Distance signée au centre, par le plus court chemin sur l'anneau. */
  const ecartDe = useCallback(
    (i: number, centre: number) => {
      const demi = n / 2;
      let d = i - centre;
      if (d > demi) d -= n;
      if (d < -demi) d += n;
      return d;
    },
    [n],
  );

  /**
   * Écrit la position de chaque carte, à la main, sans passer par React.
   *
   * `offset` est un DÉPLACEMENT de la rangée, en largeurs de carte, compté
   * dans le sens du doigt : positif, les cartes vont vers la droite, et c'est
   * donc la vidéo PRÉCÉDENTE qui se rapproche du centre. D'où le signe moins
   * quand on en déduit un changement d'index.
   */
  const poser = useCallback(
    (offset: number, centre: number) => {
      for (let i = 0; i < n; i++) {
        const el = elements.current[i];
        if (!el) continue;
        const d = ecartDe(i, centre) + offset;
        const e = etat(d);
        el.style.transform = transformDe(d, e.echelle);
        el.style.opacity = e.opacite.toFixed(4);
        el.style.zIndex = String(10 - Math.round(Math.abs(d)));
        el.style.setProperty('--net', e.net.toFixed(3));
      }
    },
    [ecartDe, n],
  );

  /** Largeur d'un pas, en pixels, mesurée sur une vraie carte. `offsetWidth`
   *  et pas `getBoundingClientRect` : la seconde tient compte du `scale`, la
   *  première non — et c'est bien la largeur non mise à l'échelle qui sert de
   *  référence au `translateX` en pourcentage. */
  const pasEnPixels = useCallback(
    () => Math.max(1, ((elements.current.find(Boolean)?.offsetWidth ?? LARGEUR_REPLI) * PAS) / 100),
    [],
  );

  /** Le seul chemin pour changer de vidéo : doigt, trackpad, flèches, points
   *  et clic sur une carte passent tous par ici. Changer de vidéo recoupe le
   *  son, puisqu'il avait été demandé pour CELLE-LÀ. */
  const aller = useCallback(
    (i: number) => {
      setActif(((i % n) + n) % n);
      setSon(false);
    },
    [n],
  );

  /**
   * Fin d'un geste : on décide où la rangée se range, et on l'y envoie.
   *
   * La durée suit le chemin qui reste. Un rattrapage de quelques pixels étalé
   * sur 420 ms traîne ; un saut de deux cartes en 200 ms claque. Le même
   * geste, donné lentement ou lancé, ne doit pas se terminer au même rythme —
   * c'est là que se joue l'essentiel de la sensation.
   */
  const ranger = useCallback(
    (offset: number, vitesse: number, centre: number) => {
      const el = rangee.current;
      const vise = offset + (vitesse * ELAN) / pasEnPixels();

      let bond = Math.round(vise);
      if (bond === 0 && Math.abs(vise) > SEUIL) bond = Math.sign(vise);
      bond = Math.max(-3, Math.min(3, bond));

      const duree = Math.round(240 + Math.min(Math.abs(bond - offset), 2) * 140);
      el?.classList.remove('rail-tire');
      el?.style.setProperty('--rail-duree', `${duree}ms`);

      // Un déplacement vers la droite rapproche la vidéo PRÉCÉDENTE : les
      // index vont à rebours du doigt.
      const cible = (((centre - bond) % n) + n) % n;

      // On écrit l'état final nous-mêmes. Si la cible est celle d'où l'on
      // part (geste annulé), React ne rendra rien, et sans cette ligne la
      // rangée resterait collée là où le doigt l'a laissée.
      poser(0, cible);
      if (cible !== actif) aller(cible);

      window.setTimeout(() => el?.style.removeProperty('--rail-duree'), duree + 80);
    },
    [actif, aller, n, pasEnPixels, poser],
  );

  /* ---- Doigt, stylet, souris ---------------------------------------------
     Rien ne passe par l'état React : chaque mouvement écrit directement dans
     le DOM, au plus une fois par image. La vitesse est lissée, parce qu'un
     relevé brut sur deux événements consécutifs donne n'importe quoi quand le
     navigateur regroupe les points. */
  const geste = useRef({
    pris: false,
    /** Le seuil est franchi : c'est un VRAI glissement, pas un clic. */
    engage: false,
    x0: 0,
    dx: 0,
    pas: LARGEUR_REPLI,
    centre: 0,
    t: 0,
    v: 0,
    trame: 0,
  });

  const prendre = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    geste.current = {
      pris: true,
      engage: false,
      x0: e.clientX,
      dx: 0,
      pas: pasEnPixels(),
      centre: actif,
      t: performance.now(),
      v: 0,
      trame: 0,
    };
  };

  const bouger = (e: React.PointerEvent) => {
    const g = geste.current;
    if (!g.pris) return;
    const brut = e.clientX - g.x0;

    /* Tant que le doigt n'a pas franchi SEUIL_GLISSE, on ne capture pas le
       pointeur et on ne bouge rien.

       Ce n'est pas du confort : capturer dès l'appui redirige tous les
       événements vers la rangée, et le `click` qui suit n'atteint plus le
       bouton de la carte. Résultat, un clic sur un téléphone voisin ne le
       ramenait plus au centre — vérifié. On recale aussi l'origine sur le
       franchissement, sinon la rangée saute des quelques pixels déjà
       parcourus au moment où elle se met à suivre. */
    if (!g.engage) {
      if (Math.abs(brut) < SEUIL_GLISSE) return;
      g.engage = true;
      g.x0 = e.clientX;
      g.t = performance.now();
      rangee.current?.setPointerCapture(e.pointerId);
      rangee.current?.classList.add('rail-tire');
      return;
    }

    const t = performance.now();
    const dx = e.clientX - g.x0;
    g.v = g.v * 0.7 + ((dx - g.dx) / Math.max(1, t - g.t)) * 0.3;
    g.dx = dx;
    g.t = t;
    if (!g.trame) {
      g.trame = requestAnimationFrame(() => {
        g.trame = 0;
        poser(g.dx / g.pas, g.centre);
      });
    }
  };

  const lacher = () => {
    const g = geste.current;
    if (!g.pris) return;
    g.pris = false;
    if (g.trame) cancelAnimationFrame(g.trame);
    g.trame = 0;
    // Jamais engagé : c'était un clic. On ne touche à rien, le `click` part
    // vers la carte.
    if (!g.engage) return;
    g.engage = false;
    // Une vitesse relevée il y a plus de 90 ms n'est plus un lancer : le
    // doigt s'était arrêté avant de se lever.
    ranger(g.dx / g.pas, performance.now() - g.t > 90 ? 0 : g.v, g.centre);
  };

  /* ---- Trackpad -----------------------------------------------------------
     Même mécanique que le doigt, et pour la même raison : un seuil qui fait
     sauter une carte d'un coup se sent immédiatement. On n'intercepte QUE le
     geste horizontal — un défilement vertical sur le carrousel doit continuer
     à faire défiler la page. */
  useEffect(() => {
    const el = rangee.current;
    if (!el) return;
    let cumul = 0;
    let centre = actif;
    let encours = false;
    let repos = 0;
    let trame = 0;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const pas = Math.max(1, ((elements.current.find(Boolean)?.offsetWidth ?? LARGEUR_REPLI) * PAS) / 100);
      if (!encours) {
        encours = true;
        centre = actif;
        cumul = 0;
        el.classList.add('rail-tire');
      }
      // Borné à deux cartes et demie : sur un trackpad, une inertie un peu
      // vive enverrait sinon la rangée à l'autre bout de la liste.
      cumul = Math.max(-2.5 * pas, Math.min(2.5 * pas, cumul + e.deltaX));
      if (!trame) {
        trame = requestAnimationFrame(() => {
          trame = 0;
          poser(-cumul / pas, centre);
        });
      }
      window.clearTimeout(repos);
      repos = window.setTimeout(() => {
        encours = false;
        if (trame) cancelAnimationFrame(trame);
        trame = 0;
        ranger(-cumul / pas, 0, centre);
      }, 110);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.clearTimeout(repos);
      if (trame) cancelAnimationFrame(trame);
      el.removeEventListener('wheel', onWheel);
    };
  }, [actif, poser, ranger]);

  /* Rien ne se lance avant que la section soit à l'écran — ni si la personne
     a demandé moins d'animations : un aperçu qui démarre seul en fait partie. */
  useEffect(() => {
    const el = rangee.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const obs = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const clavier = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    aller(actif + (e.key === 'ArrowRight' ? 1 : -1));
  };

  return (
    <div className="relative">
      {/* La rangée occupe toute la largeur de la section. Les cartes débordent
          en absolu : la section les rogne (`overflow-x: clip`), elles
          n'allongent donc jamais la page. */}
      <div className="relative [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]">
        {/* Gabarit invisible : il donne sa hauteur à la rangée, puisque toutes
            les cartes sont en position absolue. Le mesurer en JavaScript
            provoquerait un saut de mise en page au chargement. */}
        <div aria-hidden className={cn('invisible mx-auto', LARGEUR)}>
          <PhoneFrame className="max-w-none">
            <span />
          </PhoneFrame>
        </div>

        <ul
          ref={rangee}
          tabIndex={0}
          aria-roledescription="carrousel"
          aria-label="Vidéos publiées, faire défiler avec les flèches"
          onKeyDown={clavier}
          onPointerDown={prendre}
          onPointerMove={bouger}
          onPointerUp={lacher}
          onPointerCancel={lacher}
          className="rail absolute inset-0 touch-pan-y select-none focus-visible:outline-none"
        >
          {cartes.map((c, i) => {
            const d = ecartDe(i, actif);
            const e = etat(d);
            const centre = d === 0;
            return (
              <li
                key={c.id}
                ref={(el) => {
                  elements.current[i] = el;
                }}
                aria-hidden={e.opacite === 0}
                style={{
                  transform: transformDe(d, e.echelle),
                  opacity: e.opacite,
                  zIndex: 10 - Math.abs(d),
                  ['--net' as string]: e.net,
                }}
                className={cn('absolute top-0 left-1/2', LARGEUR, e.opacite === 0 && 'pointer-events-none')}
              >
                {/* Halo très diffus derrière le téléphone central : c'est lui
                    qui le décolle du fond, avec l'ombre déjà portée par le
                    cadre. Son opacité suit `--net`, donc il naît et meurt avec
                    le geste au lieu d'apparaître d'un coup à l'arrivée. */}
                <span
                  aria-hidden
                  style={{ opacity: 'var(--net)' }}
                  className="voile pointer-events-none absolute -inset-6 -z-10 rounded-[3rem] bg-[radial-gradient(circle,rgb(255_107_26/0.20),rgb(255_107_26/0.06)_45%,transparent_70%)] blur-2xl"
                />

                {/* Au centre, le seul geste utile est la coupure du son — et il
                    n'existe que si l'aperçu porte vraiment une piste audio.
                    Sinon la carte centrale n'est pas un bouton : un bouton
                    désactivé annoncé « Activer le son » promettrait une
                    commande qui n'existe pas. */}
                <Enveloppe
                  action={!centre ? () => aller(i) : sonDispo ? () => setSon((v) => !v) : null}
                  etiquette={centre ? (son ? fr.gallery.sonCouper : fr.gallery.sonActiver) : `Voir « ${c.title} »`}
                >
                  <PhoneFrame className="max-w-none">
                    <ExampleMedia
                      poster={c.poster}
                      preview={c.preview}
                      title={c.title}
                      actif={visible && centre}
                      son={son && sonDispo}
                    />

                    {/* Titre, compte et vues : seulement au centre. Sur les
                        voisines, un texte réduit et à demi effacé ne se lit
                        pas — il fait du bruit. L'opacité suit `--net` : le
                        texte s'efface AU FIL du geste, pas après. */}
                    <span
                      aria-hidden={!centre}
                      style={{ opacity: 'var(--net)' }}
                      className="voile pointer-events-none absolute inset-0 z-20"
                    >
                      <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35" />

                      {/* La pastille « TikTok » n'est posée que sur une carte
                          qui porte le lien : elle annonce où la vidéo est
                          publiée, et cette annonce doit être vérifiable d'un
                          clic. Elle est sous l'îlot de la caméra, jamais
                          dessus. */}
                      {c.url && (
                        <span className="absolute top-[34px] left-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white uppercase backdrop-blur">
                          <TikTokGlyph className="size-3" /> TikTok
                        </span>
                      )}

                      {sonDispo && centre && (
                        <span className="absolute top-[34px] right-2.5 grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur">
                          {son ? <Volume2 aria-hidden className="size-4" /> : <VolumeX aria-hidden className="size-4" />}
                        </span>
                      )}

                      <span className="absolute inset-x-0 bottom-0 p-3.5 text-left">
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
                    </span>
                  </PhoneFrame>
                </Enveloppe>
              </li>
            );
          })}
        </ul>

        {/* Les flèches encadrent le téléphone CENTRAL, pas la fenêtre : à
            l'autre bout de l'écran, on ne fait plus le lien entre la flèche et
            ce qu'elle déplace. Masquées sur téléphone, où l'on fait glisser. */}
        {/* `z-20` : les cartes voisines portent un z-index (10 moins leur rang)
            et débordent sous les flèches. Sans ça, elles passent devant et
            avalent le clic — vérifié, le clic n'arrivait jamais. */}
        <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 hidden w-[calc(15.5rem+6.5rem)] -translate-x-1/2 items-center justify-between sm:flex">
          <Fleche cote="gauche" onClick={() => aller(actif - 1)} />
          <Fleche cote="droite" onClick={() => aller(actif + 1)} />
        </div>
      </div>

      {/* Un seul bouton, sous le téléphone central, qui suit la vidéo
          affichée. Sept boutons alignés sous sept téléphones, c'était du
          désordre — et six d'entre eux menaient à une vidéo qu'on ne regardait
          pas. La hauteur est réservée même sans lien, pour que les points ne
          remontent pas d'un cran d'une vidéo à l'autre. */}
      <div className="mt-8 flex flex-col items-center gap-5 px-4">
        <div className="flex h-11 items-center">
          {courant?.url ? (
            <a
              href={courant.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line bg-surface px-5 text-[13.5px] font-semibold transition-colors hover:border-line-strong hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            >
              <TikTokGlyph className="size-3.5" />
              Voir la vidéo sur TikTok
              <ExternalLink aria-hidden className="size-3.5 opacity-60" />
              <span className="sr-only"> ({courant.title}, nouvel onglet)</span>
            </a>
          ) : (
            <span aria-hidden />
          )}
        </div>

        {/* Le point qu'on VOIT fait 6 px de haut ; celui qu'on TOUCHE fait
            24 px de côté, d'où le rembourrage. Un point de 6 px est
            impossible à viser au pouce, et l'audit `target-size` le relève. */}
        <div className="flex items-center">
          {cartes.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => aller(i)}
              aria-label={`Vidéo ${i + 1} sur ${n} : ${c.title}`}
              aria-current={i === actif}
              className="grid h-6 place-items-center px-[9px]"
            >
              <span
                className={cn(
                  'h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none',
                  i === actif ? 'w-6 bg-accent' : 'w-1.5 bg-fg/45',
                )}
              />
            </button>
          ))}
        </div>

        {/* Ce qui change de vidéo en vidéo est annoncé une seule fois ici :
            les lecteurs d'écran n'ont pas à parcourir sept cartes. */}
        <p aria-live="polite" className="sr-only">
          {courant ? `${courant.title}${courant.handle ? `, @${courant.handle}` : ''}` : ''}
        </p>

        <p className="max-w-2xl text-center text-xs text-subtle">
          {hint}
          {checked && ` Vues relevées le ${checked}.`}
        </p>
      </div>
    </div>
  );
}

/**
 * La carte, cliquable ou non. Les cartes du carrousel ne sont pas dans l'ordre
 * de tabulation : on circule avec les flèches et les points, qui le sont. Un
 * `tabIndex={-1}` évite sept arrêts de tabulation pour sept fois la même
 * action.
 */
function Enveloppe({
  action,
  etiquette,
  children,
}: {
  action: (() => void) | null;
  etiquette: string;
  children: React.ReactNode;
}) {
  if (!action) return <div className="w-full">{children}</div>;
  return (
    <button type="button" tabIndex={-1} onClick={action} aria-label={etiquette} className="block w-full">
      {children}
    </button>
  );
}

function Fleche({ cote, onClick }: { cote: 'gauche' | 'droite'; onClick: () => void }) {
  const Icone = cote === 'gauche' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={cote === 'gauche' ? 'Vidéo précédente' : 'Vidéo suivante'}
      className={cn(
        'pointer-events-auto grid size-11 place-items-center rounded-full',
        /* Fond franc et ombre portée : posées sur les téléphones voisins,
           des pastilles translucides se confondaient avec eux. */
        'border border-line-strong bg-bg/90 text-fg shadow-[0_6px_20px_-6px_rgb(0_0_0/0.9)] backdrop-blur',
        'transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
      )}
    >
      <Icone aria-hidden className="size-5" />
    </button>
  );
}
