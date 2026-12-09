'use client';

import { useEffect, useRef, useState } from 'react';
import { Bookmark, Forward, Heart, MessageCircle, Music2, Plus } from 'lucide-react';
import { formatCompact } from '@/lib/marketing';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * L'interface posée SUR la vidéo, à l'intérieur du téléphone.
 *
 * Elle existe pour une seule raison : montrer le format. Quelqu'un qui arrive
 * sur la page doit reconnaître en une seconde ce qu'il regarde — une vidéo
 * verticale telle qu'elle apparaît dans une application, pas un extrait posé
 * dans un cadre.
 *
 * TROIS RÈGLES, dans cet ordre.
 *
 * 1. AUCUN CHIFFRE INVENTÉ. Chaque compteur est facultatif ; sans valeur
 *    relevée, l'icône s'affiche SEULE. C'est volontairement visible : une
 *    rangée d'icônes sans nombre dit « on ne l'a pas encore relevé », là où
 *    un nombre plausible dirait quelque chose de faux sur une page de vente,
 *    vérifiable en un clic par le lien affiché juste dessous.
 *
 * 2. AUCUNE MARQUE REPRISE. Les icônes viennent de lucide — un cœur, une
 *    bulle, un signet, une flèche, une note. Ce sont les signes communs du
 *    format, pas les dessins de qui que ce soit. Aucun logo, aucune copie
 *    d'icône propriétaire, aucune couleur de marque empruntée.
 *
 * 3. RIEN QUI COÛTE UNE IMAGE PENDANT LE GESTE. Les deux seules animations —
 *    le disque qui tourne et le titre du son qui défile — ne tournent que sur
 *    le téléphone CENTRAL, et s'arrêtent sous `prefers-reduced-motion`. Sur
 *    les voisins, l'interface est là mais immobile, à l'opacité du téléphone
 *    qui la porte : elle s'efface avec lui, puisqu'elle est dans le même
 *    calque. Mesuré : ces deux animations ne coûtent rien (48,7 contre 49,4
 *    images par seconde à 1440 px, trois tours entrelacés) ; les ombres
 *    portées des icônes coûtent trois images par seconde à 1440 px et rien à
 *    390 px — le détail est au-dessus du voile de droite, plus bas.
 * ------------------------------------------------------------------------- */

/** Ce que l'interface a besoin de savoir de la vidéo. */
export interface InfosVideo {
  handle?: string;
  likes?: number;
  comments?: number;
  saves?: number;
  shares?: number;
  caption?: string;
  sound?: string;
}

/**
 * Le texte est blanc sur une image quelconque : sans ombre, il disparaît sur
 * un ciel clair ou un mur blanc. Deux ombres très courtes valent mieux qu'une
 * longue — elles détourent la lettre au lieu de la salir.
 */
const OMBRE = '[text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_0_8px_rgb(0_0_0/0.3)]';

/* ---------------------------------------------------------------------------
 * La colonne d'actions, à droite.
 * ------------------------------------------------------------------------- */

function Action({
  icone: Icone,
  valeur,
  rempli,
}: {
  icone: typeof Heart;
  valeur?: number;
  /** Le cœur et le signet sont pleins dans ces interfaces, pas en fil de fer. */
  rempli?: boolean;
}) {
  return (
    <span className="flex flex-col items-center gap-[3px]">
      <Icone
        aria-hidden
        strokeWidth={1.75}
        className={cn(
          'size-[22px] text-white [filter:drop-shadow(0_1px_2px_rgb(0_0_0/0.75))] sm:size-6',
          rempli && 'fill-white',
        )}
      />
      {/* Sans chiffre relevé, l'icône reste seule : voir la règle 1 en tête
          de fichier. Pas de tiret, pas de zéro, pas de « — ». */}
      {typeof valeur === 'number' && (
        <span className={cn('text-[10.5px] leading-none font-semibold text-white tabular-nums', OMBRE)}>
          {formatCompact(valeur)}
        </span>
      )}
    </span>
  );
}

function Avatar({ handle, anime }: { handle?: string; anime: boolean }) {
  /* Pas de photo : on n'a pas les avatars des créateurs, et en inventer une
     serait leur prêter un visage. L'initiale du compte suffit à dire « il y a
     quelqu'un derrière cette vidéo ». */
  const initiale = handle?.[0]?.toUpperCase() ?? '•';
  return (
    <span className="relative mb-1 block">
      <span className="grid size-[34px] place-items-center rounded-full border-[1.5px] border-white bg-[linear-gradient(140deg,#4a4a52,#23232a)] text-[13px] font-bold text-white sm:size-9">
        {initiale}
      </span>
      {/* Le « + » de l'abonnement, à cheval sur le bord bas de l'avatar. */}
      <span
        aria-hidden
        className={cn(
          'absolute -bottom-[6px] left-1/2 grid size-[15px] -translate-x-1/2 place-items-center rounded-full bg-accent',
          anime && 'transition-transform',
        )}
      >
        <Plus strokeWidth={3.5} className="size-[10px] text-on-accent" />
      </span>
    </span>
  );
}

function Disque({ anime }: { anime: boolean }) {
  return (
    <span
      className={cn(
        'mt-1 grid size-[30px] place-items-center rounded-full bg-[linear-gradient(140deg,#3b3b42,#111114_55%,#2a2a30)] sm:size-8',
        /* Le disque ne tourne que sur le téléphone central, et jamais si la
           personne a demandé moins d'animations. */
        anime && 'animate-[tourne_8s_linear_infinite] motion-reduce:animate-none',
      )}
    >
      <Music2 aria-hidden className="size-[13px] text-white/85" />
    </span>
  );
}

/* ---------------------------------------------------------------------------
 * Le bloc du bas à gauche : compte, légende, son.
 * ------------------------------------------------------------------------- */

function Legende({ texte }: { texte: string }) {
  const el = useRef<HTMLParagraphElement>(null);
  const [coupee, setCoupee] = useState(false);

  /* « … plus » ne doit apparaître QUE si le texte dépasse vraiment deux
     lignes. On le mesure une fois, après la mise en page : `scrollHeight`
     (hauteur réelle du texte) contre `clientHeight` (les deux lignes
     visibles). Une estimation au nombre de caractères se tromperait dès
     qu'une légende contient un mot long ou un mot-dièse. */
  useEffect(() => {
    const n = el.current;
    if (n) setCoupee(n.scrollHeight - n.clientHeight > 1);
  }, [texte]);

  return (
    <p
      ref={el}
      className={cn('line-clamp-2 text-[11.5px] leading-[1.35] text-white/95', OMBRE)}
    >
      {texte}
      {coupee && <span className="ml-1 font-semibold text-white/70">plus</span>}
    </p>
  );
}

function LigneSon({ texte, anime }: { texte: string; anime: boolean }) {
  return (
    <p className="mt-1.5 flex items-center gap-1.5 overflow-hidden">
      <Music2
        aria-hidden
        className="size-[12px] shrink-0 text-white [filter:drop-shadow(0_1px_2px_rgb(0_0_0/0.75))]"
      />
      <span className="relative block min-w-0 flex-1 overflow-hidden">
        {/* Le titre du son défile, comme dans l'application. Le texte est
            dupliqué pour que la boucle soit continue : la piste se décale de
            la moitié de sa largeur, donc la seconde copie arrive exactement
            là où la première est partie. */}
        <span
          className={cn(
            'flex w-max',
            anime && 'animate-[defile-son_14s_linear_infinite] motion-reduce:animate-none',
          )}
        >
          {[0, 1].map((i) => (
            <span
              key={i}
              aria-hidden={i === 1}
              className={cn('pr-8 text-[11px] whitespace-nowrap text-white/90', OMBRE)}
            >
              {texte}
            </span>
          ))}
        </span>
      </span>
    </p>
  );
}

/* ---------------------------------------------------------------------------
 * Le calque complet.
 * ------------------------------------------------------------------------- */

export function PhoneUi({
  infos,
  centre,
  etiquette,
}: {
  infos: InfosVideo;
  /** Ce téléphone est celui du centre : lui seul anime. */
  centre: boolean;
  /** Le petit libellé posé en haut. */
  etiquette: string;
}) {
  const { handle, likes, comments, saves, shares, caption, sound } = infos;

  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-20 block">
      {/* Deux dégradés, haut et bas : ils ne décorent pas, ils garantissent la
          lisibilité du texte blanc quelle que soit l'image dessous. */}
      <span className="absolute inset-x-0 top-0 block h-28 bg-gradient-to-b from-black/45 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 block h-44 bg-gradient-to-t from-black/75 via-black/35 to-transparent" />
      {/* Le voile de droite, derrière la colonne d'actions.
          Il existe parce qu'une vidéo peut être presque blanche à cet
          endroit-là : vérifié sur « La facture au supermarché », un mur clair
          occupe toute la moitié droite de l'image et les icônes blanches y
          disparaissent. Le voile seul ne suffisait pas, les ombres portées
          seules non plus — les deux ensemble, si.
          Le dégradé est RADIAL et pas linéaire : un rectangle dégradé
          laissait un bord net en haut, visible comme une arête sur un mur
          clair. Il est peint une fois et ne coûte rien ; les six ombres,
          elles, sont des `filter` recalculés à chaque image dans un calque
          mis à l'échelle. Mesuré à 1440 px sur cette machine sans carte
          graphique, trois tours entrelacés : 48,8 contre 51,9 images par
          seconde, soit trois images — à l'intérieur de la dérive de la
          machine elle-même d'un tour à l'autre. À 390 px, le format visé,
          c'est 60 dans les deux cas. Des icônes illisibles sur un fond clair
          coûtent plus cher que ces trois images-là. */}
      <span className="absolute inset-0 block bg-[radial-gradient(44%_32%_at_100%_63%,rgb(0_0_0/0.42),rgb(0_0_0/0.18)_52%,transparent_78%)]" />

      {/* L'étiquette. Elle est posée sous l'îlot de la caméra, jamais dessus. */}
      <span className="absolute top-[34px] left-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase">
        {etiquette}
      </span>

      {/* La colonne d'actions. Largeur fixe et serrée : à 390 px, le téléphone
          ne fait que 273 px de large et cette colonne mange autant de place
          sur le sujet de la vidéo. */}
      <span className="absolute right-1.5 bottom-[4.5rem] flex w-[46px] flex-col items-center gap-[11px]">
        <Avatar handle={handle} anime={centre} />
        <Action icone={Heart} valeur={likes} rempli />
        <Action icone={MessageCircle} valeur={comments} />
        <Action icone={Bookmark} valeur={saves} rempli />
        <Action icone={Forward} valeur={shares} />
        <Disque anime={centre} />
      </span>

      {/* Le bloc du bas. Il s'arrête avant la colonne d'actions. */}
      <span className="absolute right-[54px] bottom-[14px] left-3 block text-left">
        {handle && (
          <p className={cn('text-[13px] leading-tight font-bold text-white', OMBRE)}>@{handle}</p>
        )}
        {caption && (
          <span className="mt-1 block">
            <Legende texte={caption} />
          </span>
        )}
        {sound && <LigneSon texte={sound} anime={centre} />}
      </span>
    </span>
  );
}
