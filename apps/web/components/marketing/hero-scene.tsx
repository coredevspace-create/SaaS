'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { PhoneFrame } from '@/components/ui/phone-frame';
import { LogoMark } from '@/components/logo';
import { HERO_DEMOS, HERO_IDEE_DEMO, type HeroDemo } from '@/lib/marketing';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * LE HÉROS : l'idée à gauche, la vidéo à droite, le titre au milieu.
 *
 * Ce que la scène raconte, dans cet ordre : on écrit une phrase, on appuie
 * sur un bouton, et il en sort une vidéo verticale. C'est la promesse de la
 * page, jouée en douze secondes au lieu d'être décrite.
 *
 * CE QUI EST INTERDIT ICI.
 *
 * 1. Que la vidéo de droite ne corresponde pas à l'idée de gauche. Les deux
 *    viennent de la MÊME entrée de `HERO_DEMOS` : il n'y a pas de chemin par
 *    lequel elles pourraient se désynchroniser.
 * 2. Des chiffres inventés. Les compteurs de l'interface TikTok ne
 *    s'affichent que si `stats` a été relevé ; sinon les icônes restent nues.
 * 3. Voler la vedette au titre. Les téléphones sont `aria-hidden`, chargés
 *    après le premier rendu (import dynamique), ne démarrent qu'une fois le
 *    héros à l'écran, et s'arrêtent dès qu'il en sort.
 *
 * PAS DE 3D. Les téléphones sont inclinés en 2D (`rotate`), jamais en
 * `rotateY` avec perspective : une rotation 3D passe le calque en rendu
 * matriciel et le texte à l'intérieur devient flou — constaté sur le
 * carrousel, corrigé là-bas de la même façon.
 * ------------------------------------------------------------------------- */

type Phase = 'saisie' | 'generation' | 'fleche' | 'video';

/** Millisecondes par caractère frappé. */
const MS_PAR_CARACTERE = 35;
/** Temps d'arrêt une fois la phrase écrite, avant d'appuyer. */
const PAUSE_APRES_SAISIE = 550;
/** Enfoncement du bouton, puis remplissage de la barre de progression. */
const MS_CLIC = 200;
const MS_BARRE = 1500;
/** Tracé de la flèche, puis lecture de la vidéo. */
const MS_FLECHE = 900;
const MS_VIDEO = 6000;

/** Chargé seulement quand le héros entre à l'écran. Voir hero-video.tsx. */
const HeroVideo = dynamic(() => import('./hero-video'), { ssr: false });

/* ---------------------------------------------------------------------- outils */

/** `true` tant que la personne n'a pas demandé moins d'animations. */
function useAnimationsPermises() {
  // On part de `false` : au premier rendu on ne sait pas encore, et il vaut
  // mieux une scène immobile qui s'anime qu'une scène qui s'agite puis
  // s'arrête chez quelqu'un qui a demandé le contraire.
  const [permises, setPermises] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const lire = () => setPermises(!mq.matches);
    lire();
    mq.addEventListener('change', lire);
    return () => mq.removeEventListener('change', lire);
  }, []);
  return permises;
}

/**
 * `visible` : l'élément est à l'écran — rien ne tourne en dehors.
 * `vuUneFois` : il l'a été au moins une fois, ce qui autorise à monter la
 * vidéo. Les deux sont posés DANS le rappel de l'observateur, jamais dans le
 * corps d'un effet : c'est un abonnement à un système extérieur, pas un
 * rendu en cascade.
 */
function useVisible(cible: React.RefObject<HTMLElement | null>) {
  const [etat, setEtat] = useState({ visible: false, vuUneFois: false });
  useEffect(() => {
    const n = cible.current;
    if (!n) return;
    const o = new IntersectionObserver(
      ([e]) => {
        const visible = Boolean(e?.isIntersecting);
        setEtat((p) =>
          p.visible === visible && p.vuUneFois === (p.vuUneFois || visible)
            ? p
            : { visible, vuUneFois: p.vuUneFois || visible },
        );
      },
      { threshold: 0.15 },
    );
    o.observe(n);
    return () => o.disconnect();
  }, [cible]);
  return etat;
}

/**
 * La séquence : saisie → génération → flèche → vidéo, puis la paire suivante.
 *
 * Elle ne programme rien tant que `actif` est faux. Au retour à l'écran, la
 * phase en cours est rejouée depuis son début : c'est volontairement simple,
 * et invisible à l'usage puisqu'on ne revient jamais sur un héros au milieu
 * d'une animation d'une seconde.
 */
function useSequence(nombreDeDemos: number, longueurIdee: number, actif: boolean) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('saisie');
  // La frappe porte la clé de la phrase en cours : la remise à zéro se fait
  // donc DANS le rappel de l'intervalle, au premier battement d'une nouvelle
  // phrase, et jamais dans le corps de l'effet.
  const [frappe, setFrappe] = useState({ cle: '', n: 0 });
  const cle = `${index}`;
  const frappes = frappe.cle === cle ? frappe.n : 0;

  // La frappe, caractère par caractère.
  useEffect(() => {
    if (!actif || phase !== 'saisie') return;
    const h = setInterval(() => {
      setFrappe((f) => {
        if (f.cle !== cle) return { cle, n: 1 };
        if (f.n >= longueurIdee) {
          clearInterval(h);
          return f;
        }
        return { cle, n: f.n + 1 };
      });
    }, MS_PAR_CARACTERE);
    return () => clearInterval(h);
  }, [actif, phase, longueurIdee, cle]);

  // Le passage d'une phase à la suivante.
  useEffect(() => {
    if (!actif) return;
    const duree = {
      saisie: longueurIdee * MS_PAR_CARACTERE + PAUSE_APRES_SAISIE,
      generation: MS_CLIC + MS_BARRE,
      fleche: MS_FLECHE,
      video: MS_VIDEO,
    }[phase];

    const h = setTimeout(() => {
      if (phase === 'saisie') setPhase('generation');
      else if (phase === 'generation') setPhase('fleche');
      else if (phase === 'fleche') setPhase('video');
      else {
        // Une seule paire : on rejoue la même, sans remonter d'index.
        setIndex((i) => (nombreDeDemos > 1 ? (i + 1) % nombreDeDemos : i));
        setPhase('saisie');
      }
    }, duree);
    return () => clearTimeout(h);
  }, [actif, phase, longueurIdee, nombreDeDemos]);

  return { index, phase, frappes };
}

/* ------------------------------------------------------- téléphone de gauche */

/**
 * L'écran de l'application : fond clair, logo en haut, le champ « Ton idée »
 * qui se remplit, le bouton orange, la barre de progression.
 */
function EcranIdee({
  idee,
  frappes,
  phase,
  anime,
}: {
  idee: string;
  frappes: number;
  phase: Phase;
  anime: boolean;
}) {
  const d = fr.hero.demo;
  // Sous reduced-motion, la phrase est là, entière, dès le départ.
  const texte = anime ? idee.slice(0, frappes) : idee;
  const enTrainDEcrire = anime && phase === 'saisie' && frappes < idee.length;
  const enfonce = anime && phase === 'generation';
  const barre = anime && (phase === 'generation' || phase === 'fleche' || phase === 'video');

  return (
    <span className="absolute inset-0 flex flex-col gap-2.5 bg-white px-3 pt-8 pb-4 text-left">
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-tight text-fg">
        <LogoMark className="size-4" />
        Storybloc
      </span>

      <span className="mt-1 block text-[9.5px] font-semibold text-muted">{d.champ}</span>
      <span className="block flex-1 rounded-lg border border-line bg-fg/3 px-2 py-1.5 text-[10.5px] leading-[1.45] text-fg">
        {texte}
        {/* Le curseur ne clignote que pendant la frappe : une barre qui
            clignote toute seule sur un champ figé ferait croire à une
            interface en attente. */}
        {enTrainDEcrire && (
          <span className="ml-[1px] inline-block h-[1em] w-[1.5px] translate-y-[2px] animate-[clignote_1.05s_steps(2,start)_infinite] bg-accent align-baseline" />
        )}
      </span>

      <span
        className={cn(
          'block rounded-lg bg-accent py-2 text-center text-[10.5px] font-bold text-on-accent transition-transform duration-150',
          enfonce ? 'scale-[0.965]' : 'scale-100',
        )}
      >
        {d.bouton}
      </span>

      {/* La barre n'existe qu'une fois le bouton pressé : avant, il n'y a
          rien à mesurer, et une barre vide en permanence est un faux état. */}
      <span className="block h-[3px] overflow-hidden rounded-full bg-fg/10">
        <span
          className="block h-full rounded-full bg-accent transition-[width] ease-out"
          style={{ width: barre ? '100%' : '0%', transitionDuration: `${MS_BARRE}ms` }}
        />
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ la flèche */

type Boite = { x: number; y: number; w: number; h: number };

/**
 * La flèche en tirets qui relie les deux téléphones en passant SOUS le bloc
 * central.
 *
 * Les coordonnées sont mesurées, pas devinées : un `viewBox` fixe avec
 * `preserveAspectRatio="none"` aurait étiré les tirets différemment à chaque
 * largeur d'écran. On lit donc les trois boîtes et on écrit le chemin en
 * pixels réels.
 *
 * Le tracé se révèle par un masque : un trait plein, épais, dont le
 * `stroke-dashoffset` passe de sa longueur à zéro. Ce qu'on voit à travers,
 * c'est le vrai trait en tirets. Un seul chemin n'aurait pas suffi — les
 * tirets servent déjà le `stroke-dasharray`.
 */
function Fleche({
  zone,
  gauche,
  droite,
  centre,
  tracee,
  anime,
}: {
  zone: React.RefObject<HTMLDivElement | null>;
  gauche: React.RefObject<HTMLDivElement | null>;
  droite: React.RefObject<HTMLDivElement | null>;
  centre: React.RefObject<HTMLDivElement | null>;
  tracee: boolean;
  anime: boolean;
}) {
  const masque = useId().replace(/:/g, '');
  const [geo, setGeo] = useState<{
    d: string;
    pointe: string;
    caches: Boite[];
    w: number;
    h: number;
  } | null>(null);

  useLayoutEffect(() => {
    const mesurer = () => {
      const z = zone.current;
      const g = gauche.current;
      const dr = droite.current;
      const c = centre.current;
      if (!z || !g || !dr || !c) return setGeo(null);

      const base = z.getBoundingClientRect();
      const boite = (n: HTMLElement): Boite => {
        const r = n.getBoundingClientRect();
        return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
      };
      const bg = boite(g);
      const bd = boite(dr);
      const bc = boite(c);
      if (bg.w === 0 || bd.w === 0) return setGeo(null);

      // On part du bas du téléphone de gauche et on arrive au bas de celui de
      // droite : c'est le point d'attache le plus bas disponible, donc celui
      // qui laisse le plus de chances à la courbe de rester sous les boutons.
      const x1 = bg.x + bg.w * 0.9;
      const y1 = bg.y + bg.h * 0.95;
      const x2 = bd.x + bd.w * 0.1;
      const y2 = bd.y + bd.h * 0.95;

      // Le point le plus bas VOULU : sous le bloc central, donc sous le
      // dernier bouton, et jamais au-dessus des deux points d'attache.
      const bas = Math.max(bc.y + bc.h + 20, y1 + 26, y2 + 26);
      // Une Bézier cubique dont les deux poignées partagent la même ordonnée
      // ne descend qu'aux trois quarts de celle-ci : son sommet vaut
      // (y1 + y2 + 6·c) / 8. On inverse la formule pour que le creux réel
      // tombe sur `bas`. Viser la poignée faisait passer la courbe une
      // trentaine de pixels trop haut — elle barrait le bas des boutons, et
      // le bouton secondaire étant transparent, les tirets se voyaient à
      // travers.
      const creux = (8 * bas - y1 - y2) / 6;
      // Poignées resserrées vers le milieu : la courbe plonge vite près des
      // téléphones et reste plate sous les boutons, au lieu de les traverser
      // en remontant.
      const dx = (x2 - x1) * 0.42;
      const d = `M ${x1} ${y1} C ${x1 + dx} ${creux}, ${x2 - dx} ${creux}, ${x2} ${y2}`;

      // La pointe suit la tangente de fin de courbe, 3·(P3 − P2), au lieu
      // d'une orientation fixe qui se décale dès que la pente change.
      const ty = y2 - creux;
      const norme = Math.hypot(dx, ty) || 1;
      const ux = dx / norme;
      const uy = ty / norme;
      const barbe = (a: number) =>
        `${x2 - 11 * (ux * Math.cos(a) - uy * Math.sin(a))} ${y2 - 11 * (uy * Math.cos(a) + ux * Math.sin(a))}`;
      const pointe = `M ${barbe(0.46)} L ${x2} ${y2} L ${barbe(-0.46)}`;

      // Les boîtes de ce qui se lit et de ce qui se clique dans le bloc
      // central — pas le bloc entier, dont les gouttières sont vides et où
      // la flèche a tout à fait le droit de se voir.
      const caches = [...c.querySelectorAll('h1, p, a, button')].map((n) => boite(n as HTMLElement));

      setGeo({ d, pointe, caches, w: base.width, h: base.height });
    };

    // La première mesure est prise juste après la première peinture, pas
    // dans le corps de l'effet : on a besoin d'une mise en page terminée, et
    // écrire l'état ici déclencherait un rendu en cascade. Le premier rappel
    // de `ResizeObserver` ne suffit pas — il arrive avant que les classes
    // responsives aient donné leur largeur aux deux colonnes latérales
    // (constaté : aucune flèche au chargement, et elle apparaît au premier
    // redimensionnement).
    const image = requestAnimationFrame(mesurer);
    const o = new ResizeObserver(mesurer);
    if (zone.current) o.observe(zone.current);
    window.addEventListener('resize', mesurer);
    return () => {
      cancelAnimationFrame(image);
      o.disconnect();
      window.removeEventListener('resize', mesurer);
    };
  }, [zone, gauche, droite, centre]);

  // Sous reduced-motion, pas de flèche du tout : elle n'existe que pour
  // raconter un mouvement, et sans mouvement elle n'apprend rien.
  if (!geo || !anime) return null;

  // Longueur généreuse : elle n'a qu'à dépasser celle du tracé.
  const L = geo.w + geo.h;

  return (
    <svg
      aria-hidden
      width={geo.w}
      height={geo.h}
      viewBox={`0 0 ${geo.w} ${geo.h}`}
      className="pointer-events-none absolute inset-0 z-0 hidden overflow-visible lg:block"
    >
      <defs>
        <mask id={masque}>
          <path
            d={geo.d}
            fill="none"
            stroke="white"
            strokeWidth={16}
            strokeLinecap="round"
            strokeDasharray={L}
            strokeDashoffset={tracee ? 0 : L}
            style={{ transition: `stroke-dashoffset ${MS_FLECHE}ms linear` }}
          />
          {/* Ceinture et bretelles : le titre, le paragraphe et les deux
              boutons sont découpés du masque. Le bouton secondaire est
              transparent — sans ça, la courbe se verrait au travers. Là où
              la courbe passe déjà en dessous, ces rectangles ne mordent sur
              rien ; là où une largeur d'écran imprévue la ferait remonter,
              elle est coupée au lieu de barrer un bouton. */}
          {geo.caches.map((b, i) => (
            <rect
              key={i}
              x={b.x - 7}
              y={b.y - 7}
              width={b.w + 14}
              height={b.h + 14}
              rx={10}
              fill="black"
            />
          ))}
        </mask>
      </defs>
      <g mask={`url(#${masque})`} opacity={tracee ? 1 : 0.9}>
        <path
          d={geo.d}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray="9 7"
          className="animate-[fourmis_1.1s_linear_infinite] motion-reduce:animate-none"
        />
        <path
          d={geo.pointe}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/* --------------------------------------------------------------- la scène */

export function HeroScene({ children }: { children: React.ReactNode }) {
  const zone = useRef<HTMLDivElement>(null);
  const gauche = useRef<HTMLDivElement>(null);
  const droite = useRef<HTMLDivElement>(null);
  const centre = useRef<HTMLDivElement>(null);

  const anime = useAnimationsPermises();
  const { visible, vuUneFois } = useVisible(zone);
  const actif = anime && visible;

  const demo: HeroDemo | null = HERO_DEMOS.length > 0 ? HERO_DEMOS[0]! : null;
  const idees = HERO_DEMOS.length > 0 ? HERO_DEMOS.map((h) => h.idea) : [HERO_IDEE_DEMO];
  const { index, phase, frappes } = useSequence(idees.length, idees[0]!.length, actif);
  const idee = idees[index] ?? idees[0]!;
  const courante = HERO_DEMOS[index] ?? demo;

  // La vidéo n'est montée qu'une fois le héros vu une première fois : avant,
  // il n'y a ni balise vidéo ni calque TikTok dans le document.
  const montee = vuUneFois;

  return (
    <div
      ref={zone}
      className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-y-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-x-6 xl:gap-x-10"
    >
      <Fleche
        zone={zone}
        gauche={gauche}
        droite={droite}
        centre={centre}
        tracee={actif && (phase === 'fleche' || phase === 'video')}
        anime={anime}
      />

      {/* Téléphone de gauche : l'idée. Incliné vers le titre, et posé un peu
          plus bas que celui de droite — deux objets strictement symétriques
          ont l'air d'un gabarit, pas d'une scène. */}
      <div
        ref={gauche}
        aria-hidden
        className="hidden w-[10.5rem] justify-self-end lg:block lg:translate-y-5 xl:w-[13rem] xl:translate-y-6"
      >
        <PhoneFrame className="max-w-none rotate-6">
          <EcranIdee idee={idee} frappes={frappes} phase={phase} anime={anime} />
        </PhoneFrame>
      </div>

      {/* Le bloc central garde sa largeur : la colonne est en `auto`, donc
          dimensionnée par son contenu, et les deux `1fr` se partagent ce qui
          reste. Les téléphones ne peuvent ni le pousser ni le recouvrir. */}
      <div ref={centre} className="relative z-10 mx-auto w-full max-w-2xl lg:max-w-xl xl:max-w-2xl">
        {children}
      </div>

      {/* Téléphone de droite : la vidéo. */}
      <div
        ref={droite}
        aria-hidden={courante === null ? undefined : true}
        className="hidden w-[10.5rem] justify-self-start lg:block lg:-translate-y-2 xl:w-[13rem] xl:-translate-y-3"
      >
        <PhoneFrame className="max-w-none -rotate-6">
          {montee && (
            <HeroVideo demo={courante} joue={phase === 'video'} anime={anime} />
          )}
        </PhoneFrame>
      </div>

      {/* Sous 1024 px : un seul téléphone, sous les boutons. Il joue la même
          séquence — l'idée s'écrit, on appuie, l'écran bascule sur la vidéo —
          sans flèche ni second appareil, qui ne tiendraient pas en largeur. */}
      <div aria-hidden className="w-[11rem] justify-self-center lg:hidden">
        <PhoneFrame className="max-w-none">
          {phase === 'video' && montee ? (
            <HeroVideo demo={courante} joue anime={anime} />
          ) : (
            <EcranIdee idee={idee} frappes={frappes} phase={phase} anime={anime} />
          )}
        </PhoneFrame>
      </div>
    </div>
  );
}
