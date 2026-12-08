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
 * Son coupé, toujours : une vidéo qui démarre avec le son sur une page
 * d'accueil est insupportable, et les navigateurs refusent de toute façon la
 * lecture automatique sonore.
 *
 * Et de toute manière il n'y a aujourd'hui rien à entendre : les fichiers
 * d'aperçu de public/examples/tiktok/ sont encodés SANS piste audio (voir le
 * README de ce dossier). Le carrousel ne propose donc aucune commande de son
 * — un bouton mort vaut moins que pas de bouton. `son` existe pour le jour où
 * les aperçus seront réencodés avec leur piste : il suffira alors de passer
 * `audio: true` sur la ligne concernée dans lib/marketing.ts.
 */
export function ExampleMedia({ poster, preview, title, actif, son = false, precharge = 'none' }: {
  poster: string | null;
  preview: string | null;
  title: string;
  /** Cette carte est au centre et la section est à l'écran. */
  actif: boolean;
  /** Le son a été demandé pour CETTE carte. Sans piste audio, sans effet. */
  son?: boolean;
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

  // L'effet ne fait que demander ; c'est la vidéo elle-même qui dit si elle
  // joue, par ses événements. Une promesse `play()` tenue ne garantit pas que
  // l'image soit là, et un `pause()` peut venir du navigateur (onglet caché,
  // économie de batterie) sans passer par ici.
  //
  // `muted` est posé sur la balise et pas en attribut JSX : React ne remet pas
  // à jour cette propriété-là de façon fiable une fois l'élément monté.
  useEffect(() => {
    const v = video.current;
    if (!v || !preview) return;
    v.muted = !(actif && son);
    if (actif) {
      v.play().catch(() => {
        /* lecture refusée (économie de données, batterie) : l'affiche reste */
      });
    } else {
      v.pause();
      v.currentTime = 0;
    }
  }, [actif, son, preview]);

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
    </div>
  );
}
