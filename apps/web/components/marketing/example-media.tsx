'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Affiche + aperçu vidéo d'une carte du carrousel.
 *
 * La lecture n'est PAS décidée ici : le carrousel passe `actif`, et une seule
 * carte à la fois le reçoit — celle du centre. C'est ce qui garantit qu'une
 * seule vidéo joue, quel que soit le nombre de cartes à l'écran.
 *
 * Préchargement : la page d'accueil ne télécharge que les affiches, soit une
 * quarantaine de kilo-octets par carte. Les voisines immédiates du centre
 * reçoivent `preload="metadata"` — quelques kilo-octets d'en-tête, de quoi
 * démarrer sans attendre quand elles arrivent ; au-delà, `none`.
 *
 * La balise <video> reste MONTÉE et garde son `src` d'un bout à l'autre. On
 * ne fait que `play()` et `pause()`. Démonter la vidéo ou changer sa source
 * en plein glissement, c'est jeter le décodeur et tout recharger au moment
 * précis où la page a besoin de tout son souffle pour animer.
 *
 * Son coupé, toujours, et il n'y a aucune commande pour le rétablir : une
 * vidéo qui démarre avec le son sur une page d'accueil est insupportable, les
 * navigateurs refusent de toute façon la lecture automatique sonore, et les
 * fichiers d'aperçu de public/examples/tiktok/ sont de surcroît encodés SANS
 * piste audio (voir le README de ce dossier). Un bouton de son vaudrait moins
 * que pas de bouton. Le jour où un aperçu sera réencodé avec sa piste, c'est
 * un choix à reprendre ENTIÈREMENT — pas un drapeau à rallumer.
 */
export function ExampleMedia({ poster, preview, title, actif, precharge = 'none' }: {
  poster: string | null;
  preview: string | null;
  title: string;
  /** Cette carte est au centre et la section est à l'écran. */
  actif: boolean;
  /**
   * Ce que le navigateur a le droit d'aller chercher d'avance.
   *
   * `metadata` sur les voisines immédiates : quelques kilo-octets d'en-tête,
   * de quoi démarrer sans attendre quand elles arrivent au centre.
   * `none` au-delà — il n'y a aucune raison de télécharger huit vidéos pour
   * en regarder une.
   */
  precharge?: 'none' | 'metadata';
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [joue, setJoue] = useState(false);
  /** La barre de progression, pilotée à la main (voir plus bas). */
  const barre = useRef<HTMLSpanElement>(null);

  // L'effet ne fait que demander ; c'est la vidéo elle-même qui dit si elle
  // joue, par ses événements. Une promesse `play()` tenue ne garantit pas que
  // l'image soit là, et un `pause()` peut venir du navigateur (onglet caché,
  // économie de batterie) sans passer par ici.
  //
  // `muted` est posé sur la balise ET en attribut JSX : React ne remet pas à
  // jour cette propriété-là de façon fiable une fois l'élément monté, et une
  // vidéo d'accueil qui sort du son est un accident qu'on ne veut pas.
  useEffect(() => {
    const v = video.current;
    if (!v || !preview) return;
    v.muted = true;
    if (actif) {
      v.play().catch(() => {
        /* lecture refusée (économie de données, batterie) : l'affiche reste */
      });
    } else {
      v.pause();
      v.currentTime = 0;
      /* La barre revient à zéro avec la vidéo : sans cela, une carte qu'on
         quitte garde l'avancement de sa dernière lecture. */
      if (barre.current) barre.current.style.scale = '0 1';
    }
  }, [actif, preview]);

  /* LA BARRE DE PROGRESSION.
     Elle avance avec la lecture, et elle le fait SANS passer par React : sa
     largeur est écrite directement dans le DOM, image par image, tant que la
     vidéo joue. Un état React rafraîchi soixante fois par seconde ferait
     rendre toute la carte à chaque image, et le carrousel partage le même
     fil — c'est exactement ce qu'on a passé la refonte précédente à
     supprimer.
     `timeupdate` ne suffit pas : le navigateur ne l'émet que trois ou quatre
     fois par seconde, et la barre avancerait par à-coups visibles.

     On écrit `style.scale` et PAS `style.transform` : en Tailwind v4, la
     classe `scale-x-0` ne compile plus vers `transform`, mais vers la
     propriété indépendante `scale: 0 1`. Les deux se multiplient — un
     `transform: scaleX(0.4)` posé à côté d'un `scale: 0 1` donne toujours
     zéro, et la barre reste invisible. Vérifié dans le navigateur :
     `getComputedStyle(barre).scale` vaut bien « 0 1 ». */
  useEffect(() => {
    const v = video.current;
    const b = barre.current;
    if (!v || !b || !joue) return;
    let id = 0;
    const suivre = () => {
      const d = v.duration;
      if (d > 0) b.style.scale = `${(v.currentTime / d).toFixed(4)} 1`;
      id = requestAnimationFrame(suivre);
    };
    id = requestAnimationFrame(suivre);
    return () => cancelAnimationFrame(id);
  }, [joue]);

  /* `preload` est posé à la main, pour la même raison que `muted` : React ne
     réapplique pas de façon fiable un attribut de média déjà monté. Et c'est
     bien un attribut qu'on veut faire évoluer — la balise, elle, ne bouge
     plus : on ne démonte jamais une vidéo et on ne touche jamais à son `src`
     pendant un glissement. Remplacer une source, c'est jeter le décodeur et
     tout recharger, exactement au moment où la page a besoin de ses
     ressources pour animer. */
  useEffect(() => {
    const v = video.current;
    if (v && v.preload !== precharge) v.preload = precharge;
  }, [precharge]);

  return (
    <div className="absolute inset-0">
      {poster ? (
        <Image src={poster} alt={title} fill sizes="(max-width: 640px) 76vw, 248px" className="object-cover" />
      ) : (
        <span aria-hidden className="absolute inset-0 bg-[radial-gradient(130%_90%_at_50%_0%,rgb(var(--raised)),rgb(var(--bg)))]" />
      )}

      {preview && (
        <video
          ref={video}
          src={preview}
          muted
          loop
          playsInline
          preload={precharge}
          aria-hidden
          onPlaying={() => setJoue(true)}
          onPause={() => setJoue(false)}
          className={cn('absolute inset-0 size-full object-cover transition-opacity duration-300', joue ? 'opacity-100' : 'opacity-0')}
        />
      )}

      {/* Pastille de lecture : le repère visuel d'une vidéo, tant qu'elle ne
          joue pas. Elle n'est plus cliquable — c'est le défilement qui décide
          de ce qui joue, et le bouton sous le téléphone qui ouvre TikTok. */}
      {preview && (
        <span
          aria-hidden
          className={cn(
            'absolute top-1/2 left-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-opacity',
            joue && 'opacity-0',
          )}
        >
          <Play className="size-5 translate-x-[1px]" fill="currentColor" />
        </span>
      )}

      {/* La barre de progression, tout en bas, à l'intérieur de l'écran.
          `scaleX` et pas `width` : une largeur qui change relance la mise en
          page à chaque image, une mise à l'échelle non. */}
      {preview && (
        <span aria-hidden className="absolute inset-x-0 bottom-0 z-30 block h-[2px] bg-white/25">
          <span
            ref={barre}
            className="block size-full origin-left scale-x-0 bg-white/90 will-change-[scale]"
          />
        </span>
      )}
    </div>
  );
}
