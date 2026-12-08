'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import type { UseEmblaCarouselType } from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { PhoneFrame } from '@/components/ui/phone-frame';
import { ExampleMedia } from './example-media';
import { formatViews } from '@/lib/marketing';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

/**
 * L'API d'Embla, prise là où elle est déjà typée : la deuxième valeur du
 * crochet. Le type vit dans le paquet `embla-carousel` (le moteur), qui n'est
 * ici qu'une dépendance indirecte — l'importer directement marcherait
 * aujourd'hui et casserait le jour où pnpm cesse de le remonter.
 */
type Embla = NonNullable<UseEmblaCarouselType[1]>;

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
 * Pas de rotation 3D : un cadre dessiné en CSS et un texte rendu par le
 * navigateur ne survivent pas à un `rotateY` — les montants se déforment et
 * les lettres deviennent floues.
 *
 * Pas de `width`, de `height`, de `filter` ni d'`box-shadow` animés non plus :
 * ces propriétés-là repassent par la mise en page ou par une nouvelle
 * rastérisation à chaque image. `transform` et `opacity`, et rien d'autre,
 * c'est ce que le compositeur sait faire sans réveiller le fil principal.
 *
 * Les quatre paliers sont les états aux distances ENTIÈRES. Entre deux
 * d'entre eux on interpole, parce que pendant un glissement la distance au
 * centre n'a aucune raison d'être un nombre rond.
 * ------------------------------------------------------------------------- */
const RANGS = [
  { echelle: 1, opacite: 1 },
  { echelle: 0.86, opacite: 0.55 },
  { echelle: 0.74, opacite: 0.2 },
  { echelle: 0.7, opacite: 0 },
];

/**
 * L'état d'une carte à la distance `d` du centre, en diapositives.
 *
 * `net` vaut 1 au centre et tombe à 0 dès la première voisine : c'est lui qui
 * pilote l'opacité du halo orange, du titre, du compte et des vues. Ils
 * s'effacent donc AU FIL du geste, pas à son terme.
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

/** Largeur d'une diapositive, en fraction de la largeur du téléphone.
 *  En dessous de 1, les téléphones se chevauchent légèrement une fois mis à
 *  l'échelle — c'est ce léger empiétement qui dit « il y en a d'autres »
 *  sans voler la vedette au central. */
const PAS = 0.93;

/** Largeur d'une diapositive en rem sur grand écran. */
const PAS_REM = 15.5 * PAS;

/**
 * Combien de diapositives la fenêtre peut montrer, au plus.
 *
 * C'est ce qui rend la boucle vraiment sans fin, et c'est contre-intuitif :
 * il faut une fenêtre PLUS ÉTROITE que la rangée, pas plus large.
 *
 * Embla ne duplique pas les cartes. Pour donner l'illusion de l'infini, il
 * déplace les diapositives d'un bout à l'autre au fil du défilement. Il ne
 * peut déplacer que ce qui est sorti de la fenêtre : si la fenêtre avale
 * presque toute la rangée, il ne reste rien à déplacer, et on arrive au
 * bout pour de bon. Mesuré sur un écran de 1920 px avec la borne
 * précédente — huit diapositives moins un cheveu — la rangée ne couvrait
 * plus que de −349 px à +124 px autour du centre : un grand vide à droite.
 *
 * Cinq, c'est trois diapositives de réserve avec les huit vidéos actuelles.
 * Vérifié plein à 768, 1024, 1280, 1440, 1728, 1920 et 2560 px. On ne perd
 * rien à l'image — au-delà de la deuxième voisine l'opacité est déjà nulle —
 * et on y gagne : moins de téléphones à composer à chaque image, mesuré à
 * 46 i/s contre 37 avec une fenêtre de six, sur trois tours en 1440 px.
 */
const FENETRE_MAX = 5;

/** À combien de pixels de sa place un téléphone est « arrivé », pour l'œil. */
const ARRIVEE = 6;

/**
 * Le carrousel des vidéos publiées, porté par Embla.
 *
 * Le glissement à la main est l'interaction PRINCIPALE : les flèches et les
 * points sont là pour ceux qui préfèrent viser, mais c'est le doigt qui
 * commande. Tout ce qui suit découle de là.
 *
 * Ce que la mécanique doit tenir, dans l'ordre d'importance :
 *   · l'échelle et l'opacité de chaque téléphone sont recalculées à CHAQUE
 *     image, depuis sa distance au centre, et écrites directement dans le
 *     DOM. Aucun rendu React pendant le glissement : un rendu par mouvement
 *     de doigt ne tient pas soixante images par seconde, et ça s'accroche ;
 *   · une seule vidéo joue, celle du centre, son coupé, et on n'en change
 *     qu'à l'ARRIVÉE du téléphone — jamais en plein geste, où décoder une
 *     nouvelle vidéo pendant qu'on anime se voit tout de suite ;
 *   · les balises <video> restent montées et gardent leur `src` : on ne fait
 *     que `play()` / `pause()` ;
 *   · rien ne joue tant que la section n'est pas à l'écran, ni si la personne
 *     a demandé moins d'animations.
 */
export function Carousel({ cartes, checked, hint }: { cartes: Carte[]; checked: string | null; hint: string }) {
  const n = cartes.length;

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,
      align: 'center',
      containScroll: false,
      dragFree: false,
      duration: 25,
      skipSnaps: false,
    },
    // Le trackpad : `forceWheelAxis: 'x'` ne capte QUE le geste horizontal,
    // le défilement vertical de la page continue de passer.
    [WheelGesturesPlugin({ forceWheelAxis: 'x' })],
  );

  /** Ce que montrent les points et les flèches : l'index visé, mis à jour dès
   *  que le carrousel change de cible, donc pendant le geste. */
  const [vise, setVise] = useState(0);
  /** Ce qui JOUE. Change seulement une fois la destination connue ET le doigt
   *  levé — jamais au milieu d'un glissement. */
  const [pose, setPose] = useState(0);
  const dernierPose = useRef(0);
  const [visible, setVisible] = useState(false);
  const [son, setSon] = useState(false);

  const courant = cartes[pose];
  const sonDispo = Boolean(courant?.audio && courant?.preview);

  /* ---- L'effet continu ----------------------------------------------------
     Repris de l'exemple officiel « tween scale » d'Embla : on part du
     `scrollProgress` et des points d'accroche pour obtenir, pour chaque
     diapositive, sa distance signée au centre. Le passage par `slideLooper`
     est ce qui rend la chose juste EN BOUCLE : une diapositive recopiée de
     l'autre côté doit être mesurée depuis sa position recopiée, pas depuis sa
     position d'origine, sinon elle apparaît en pleine taille au mauvais
     endroit. */
  const noeuds = useRef<(HTMLElement | null)[]>([]);

  const relever = useCallback((api: Embla) => {
    noeuds.current = api.slideNodes().map((n) => n.querySelector<HTMLElement>('[data-tween]'));
  }, []);

  const animer = useCallback((api: Embla) => {
    const moteur = api.internalEngine();
    const avance = api.scrollProgress();
    const accroches = api.scrollSnapList();

    accroches.forEach((accroche, index) => {
      let ecart = accroche - avance;

      moteur.slideRegistry[index]?.forEach((diapo) => {
        if (moteur.options.loop) {
          moteur.slideLooper.loopPoints.forEach((boucle) => {
            const cible = boucle.target();
            if (diapo === boucle.index && cible !== 0) {
              if (Math.sign(cible) === -1) ecart = accroche - (1 + avance);
              if (Math.sign(cible) === 1) ecart = accroche + (1 - avance);
            }
          });
        }

        // `ecart` est une fraction du parcours total ; multiplié par le nombre
        // d'accroches, il devient une distance en DIAPOSITIVES.
        const d = ecart * accroches.length;
        const e = etat(d);
        const noeud = noeuds.current[diapo];
        if (!noeud) return;
        noeud.style.transform = `scale(${e.echelle.toFixed(4)})`;
        noeud.style.opacity = e.opacite.toFixed(4);
        noeud.style.setProperty('--net', e.net.toFixed(3));
        // Le z-index va sur la diapositive : en boucle, Embla écrit lui-même
        // un `transform` dessus pour la recopier de l'autre côté, on ne lui
        // marche donc jamais sur les pieds.
        const diapositive = noeud.parentElement;
        if (diapositive) diapositive.style.zIndex = String(10 - Math.min(9, Math.round(Math.abs(d))));
      });
    });
  }, []);

  useEffect(() => {
    if (!emblaApi) return;

    const surReinit = (api: Embla) => {
      relever(api);
      animer(api);
    };
    /* `scroll` est émis à chaque image tant que le carrousel bouge : c'est là
       qu'on anime, et c'est là qu'on guette l'arrivée. */
    const surDefile = (api: Embla) => {
      animer(api);
      poserSiArrive(api);
    };
    const surSelect = () => setVise(emblaApi.selectedScrollSnap());

    /* Quand changer la vidéo qui joue.
     *
     * Ni pendant le geste, ni une seconde et demie après. Les deux bornes
     * évidentes sont mauvaises :
     *
     * · changer au fil du glissement, c'est décoder une vidéo pendant qu'on
     *   anime — mesuré ici, ça coûte une image sur quatre en 1440 px ;
     * · attendre `settle`, l'événement d'Embla, c'est attendre l'arrêt au
     *   centième de pixel près. La fin de course est exponentielle : elle
     *   met environ une seconde et demie à franchir ce seuil, bien après
     *   que le téléphone a l'air posé. On regarderait une image fixe.
     *
     * Le bon moment est l'ARRIVÉE : le téléphone est à quelques pixels de sa
     * place, l'œil le croit immobile, et plus rien d'important ne bouge. On
     * le détecte depuis l'écart à la cible, qu'on a déjà sous la main à
     * chaque image. Tant que le doigt est posé, rien ne se décide : la
     * destination n'est pas encore connue. */
    const poserSiArrive = (api: Embla) => {
      const moteur = api.internalEngine();
      if (moteur.dragHandler.pointerDown()) return;
      if (Math.abs(moteur.target.get() - moteur.offsetLocation.get()) > ARRIVEE) return;
      const i = api.selectedScrollSnap();
      if (dernierPose.current === i) return;
      dernierPose.current = i;
      setPose(i);
    };

    const surRepos = () => {
      setVise(emblaApi.selectedScrollSnap());
      poserSiArrive(emblaApi);
    };

    // Curseur : « main ouverte » au survol, « main fermée » pendant le geste.
    // Par classe et pas par état React — c'est pendant le glissement.
    const racine = emblaApi.rootNode();
    const prise = () => racine.classList.add('tient');
    const lacher = () => racine.classList.remove('tient');

    relever(emblaApi);
    animer(emblaApi);
    surSelect();
    surRepos();

    emblaApi
      .on('scroll', surDefile)
      .on('reInit', surReinit)
      .on('slideFocus', animer)
      .on('select', surSelect)
      .on('settle', surRepos)
      .on('pointerDown', prise)
      .on('pointerUp', lacher);

    return () => {
      emblaApi
        .off('scroll', surDefile)
        .off('reInit', surReinit)
        .off('slideFocus', animer)
        .off('select', surSelect)
        .off('settle', surRepos)
        .off('pointerDown', prise)
        .off('pointerUp', lacher);
    };
  }, [animer, emblaApi, relever]);

  /* Moins d'animations demandé : plus d'inertie longue. On ne coupe pas le
     glissement — tirer un objet du doigt n'est pas une animation —, on
     raccourcit la remise en place à presque rien. */
  useEffect(() => {
    if (!emblaApi) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    emblaApi.reInit({ duration: 1 });
  }, [emblaApi]);

  /* Rien ne joue avant que la section soit à l'écran — ni si la personne a
     demandé moins d'animations : un aperçu qui démarre seul en fait partie. */
  useEffect(() => {
    const el = emblaApi?.rootNode();
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const obs = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [emblaApi]);

  const allerA = useCallback(
    (i: number) => {
      setSon(false);
      emblaApi?.scrollTo(i);
    },
    [emblaApi],
  );

  const clavier = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setSon(false);
    if (e.key === 'ArrowRight') emblaApi?.scrollNext();
    else emblaApi?.scrollPrev();
  };

  /** Distance au centre sur l'anneau, pour le préchargement. Approximation
   *  suffisante : elle ne sert qu'à décider quels fichiers valent un aller-
   *  retour réseau. */
  const distance = (i: number) => {
    const demi = n / 2;
    let d = Math.abs(i - vise);
    if (d > demi) d = n - d;
    return d;
  };

  return (
    <div className="relative">
      {/* La fenêtre d'Embla. `overflow: hidden` est une exigence de la
          bibliothèque, et accessoirement la garantie qu'aucun téléphone ne
          sorte allonger la page. Sa largeur est bornée pour que la boucle
          ait toujours de la matière à déplacer — voir FENETRE_MAX. */}
      <div
        ref={emblaRef}
        style={{ maxWidth: `${Math.min(FENETRE_MAX, Math.max(1, n - 2)) * PAS_REM}rem` }}
        className={cn(
          'carrousel mx-auto overflow-hidden',
          '[mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]',
        )}
      >
        {/* `touch-pan-y` : le geste vertical reste à la page, l'horizontal
            revient au carrousel. Sans ça, le défilement de la page se bloque
            dès qu'on pose le doigt sur un téléphone. */}
        <ul
          tabIndex={0}
          aria-roledescription="carrousel"
          aria-label="Vidéos publiées, faire défiler au doigt ou avec les flèches"
          onKeyDown={clavier}
          className="flex touch-pan-y select-none focus-visible:outline-none"
        >
          {cartes.map((c, i) => {
            const centre = i === pose;
            const d = distance(i);
            return (
              <li key={c.id} className="relative shrink-0 grow-0 basis-[var(--pas)] px-0">
                {/* Le seul nœud qu'on anime. Il est DANS la diapositive, parce
                    qu'en boucle Embla pose son propre `transform` sur la
                    diapositive elle-même. */}
                <div data-tween className="tween mx-auto w-[var(--tel)] will-change-transform">
                  {/* Halo très diffus derrière le téléphone central : c'est lui
                      qui le décolle du fond. Son opacité suit `--net`, donc il
                      naît et meurt avec le geste.

                      Le flou est DANS le dégradé, pas dans un `filter`. Ce
                      halo vit à l'intérieur du nœud qu'on met à l'échelle : un
                      `blur()` y serait recalculé à chaque image, et il coûtait
                      à lui seul la moitié des images par seconde en 1440 px
                      (30 i/s au lieu de 60). Des arrêts rapprochés font le
                      même dégradé, une fois pour toutes. */}
                  <span
                    aria-hidden
                    style={{ opacity: 'var(--net)' }}
                    className="pointer-events-none absolute -inset-10 -z-10 bg-[radial-gradient(closest-side,rgb(255_107_26/0.17),rgb(255_107_26/0.10)_32%,rgb(255_107_26/0.04)_58%,transparent_78%)]"
                  />

                  {/* Au centre, le seul geste utile est la coupure du son — et
                      il n'existe que si l'aperçu porte vraiment une piste
                      audio. Sinon la carte centrale n'est pas un bouton : un
                      bouton désactivé annoncé « Activer le son » promettrait
                      une commande qui n'existe pas.

                      Un glissement ne déclenche jamais ce clic : Embla écoute
                      `click` en phase de capture sur la fenêtre et l'annule
                      quand le pointeur a bougé. */}
                  <Enveloppe
                    action={!centre ? () => allerA(i) : sonDispo ? () => setSon((v) => !v) : null}
                    etiquette={centre ? (son ? fr.gallery.sonCouper : fr.gallery.sonActiver) : `Voir « ${c.title} »`}
                  >
                    <PhoneFrame className="max-w-none">
                      <ExampleMedia
                        poster={c.poster}
                        preview={c.preview}
                        title={c.title}
                        actif={visible && centre}
                        son={son && sonDispo}
                        precharge={d <= 1 ? 'metadata' : 'none'}
                      />

                      {/* Titre, compte et vues : seulement au centre. Sur les
                          voisines, un texte réduit et à demi effacé ne se lit
                          pas — il fait du bruit. L'opacité suit `--net` : il
                          s'efface au fil du geste. */}
                      <span
                        aria-hidden={!centre}
                        style={{ opacity: 'var(--net)' }}
                        className="pointer-events-none absolute inset-0 z-20"
                      >
                        <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35" />

                        {/* La pastille « TikTok » n'est posée que sur une carte
                            qui porte le lien : elle annonce où la vidéo est
                            publiée, et cette annonce doit être vérifiable d'un
                            clic. Elle est sous l'îlot de la caméra, jamais
                            dessus. */}
                        {c.url && (
                          <span className="absolute top-[34px] left-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white uppercase">
                            <TikTokGlyph className="size-3" /> TikTok
                          </span>
                        )}

                        {sonDispo && centre && (
                          <span className="absolute top-[34px] right-2.5 grid size-8 place-items-center rounded-full bg-black/70 text-white">
                            {son ? (
                              <Volume2 aria-hidden className="size-4" />
                            ) : (
                              <VolumeX aria-hidden className="size-4" />
                            )}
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
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Les flèches encadrent le téléphone CENTRAL, pas la fenêtre : à
          l'autre bout de l'écran, on ne fait plus le lien entre la flèche et
          ce qu'elle déplace. Elles sont HORS de la fenêtre d'Embla, pour
          échapper au fondu des bords et au masque. Masquées sur téléphone, où
          l'on fait glisser. */}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 hidden w-[calc(15.5rem+6.5rem)] -translate-x-1/2 items-center justify-between sm:flex">
        <Fleche
          cote="gauche"
          onClick={() => {
            setSon(false);
            emblaApi?.scrollPrev();
          }}
        />
        <Fleche
          cote="droite"
          onClick={() => {
            setSon(false);
            emblaApi?.scrollNext();
          }}
        />
      </div>

      {/* Un seul bouton, sous le téléphone central, qui suit la vidéo
          affichée. Sept boutons alignés sous sept téléphones, c'était du
          désordre — et six d'entre eux menaient à une vidéo qu'on ne regardait
          pas. Il change au repos, pas en plein geste. La hauteur est réservée
          même sans lien, pour que les points ne remontent pas d'un cran d'une
          vidéo à l'autre. */}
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
              onClick={() => allerA(i)}
              aria-label={`Vidéo ${i + 1} sur ${n} : ${c.title}`}
              aria-current={i === vise}
              className="grid h-6 place-items-center px-[9px]"
            >
              <span
                className={cn(
                  'h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none',
                  i === vise ? 'w-6 bg-accent' : 'w-1.5 bg-fg/45',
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
           des pastilles translucides se confondaient avec eux. Opaque, et
           sans flou d'arrière-plan : la flèche surplombe des téléphones qui
           défilent, et un `backdrop-filter` au-dessus d'une image qui bouge
           se recalcule à chaque image. */
        'border border-line-strong bg-bg text-fg shadow-[0_6px_20px_-6px_rgb(0_0_0/0.9)]',
        'transition-colors hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
      )}
    >
      <Icone aria-hidden className="size-5" />
    </button>
  );
}
