'use client';
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { LaptopFrame } from '@/components/ui/laptop-frame';
import { VSL } from '@/lib/marketing';
import { fr } from '@/messages/fr';

/**
 * Emplacement de la vidéo de présentation, posé dans la maquette de portable.
 *
 * Sans `src`, il affiche un emplacement propre, et le clic sur le bouton
 * ouvre une note : « bientôt disponible ». Pas une erreur, pas un bouton
 * mort — il n'y a rien de cassé, juste rien encore à lire. Le jour où la VSL
 * existe, il suffit de renseigner VSL.src dans lib/marketing.ts : rien
 * d'autre à toucher.
 *
 * Le son : une VSL est une vidéo qu'on vient écouter, et le lecteur démarre
 * donc AVEC le son quand c'est la personne qui appuie sur lecture — le geste
 * l'autorise. Si le navigateur refuse quand même (économie de données,
 * onglet en arrière-plan), on repart en silencieux plutôt que de ne rien
 * lire. Il n'y a pas de bouton de son : les commandes natives de la balise
 * apparaissent dès la lecture lancée et savent déjà le faire.
 */
export function VslScreen({
  src = VSL.src,
  poster = VSL.poster,
  onEtat,
  className = '',
}: {
  src?: string;
  poster?: string;
  /** Prévient la section du changement d'état, qui gèle le mur pendant la
   *  lecture : un décor qui bouge derrière une vidéo qu'on regarde tire l'œil
   *  exactement là où il ne faut pas. */
  onEtat?: (lecture: boolean) => void;
  className?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState(false);

  const etat = (v: boolean) => {
    setPlaying(v);
    onEtat?.(v);
  };

  // La note s'effface d'elle-même : elle n'a rien à faire rester à l'écran.
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(false), 5000);
    return () => window.clearTimeout(t);
  }, [note]);

  /* L'intitulé contient le texte visible du bouton. Sans ça, le nom
     accessible (« Lire la vidéo de présentation ») ne reprend pas ce qui est
     écrit dessous (« Voir la démo · 1 min ») : quelqu'un qui pilote à la voix
     dit ce qu'il lit, et la commande ne part pas. C'est le critère WCAG
     2.5.3, relevé par l'audit `label-content-name-mismatch`. */
  const etiquette = (texte: string) => `${texte} — lire la vidéo de présentation`;

  const lire = () => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {
        /* lecture refusée : l'affiche reste */
      });
    });
  };

  return (
    <LaptopFrame className={`pose-3d ${className}`}>
      {src ? (
        <>
          <video
            ref={video}
            className="size-full object-cover"
            src={src}
            poster={poster || undefined}
            controls={playing}
            muted
            playsInline
            preload="none"
            aria-label={VSL.label}
            onPlay={() => etat(true)}
            onPause={() => etat(false)}
            onEnded={() => etat(false)}
          />
          {!playing && (
            <button
              type="button"
              onClick={lire}
              className="absolute inset-0 z-20 grid place-items-center bg-black/35 transition-colors hover:bg-black/20"
              aria-label={etiquette(fr.vsl.cue)}
            >
              <Pastille cue={fr.vsl.cue} />
            </button>
          )}
        </>
      ) : (
        /* Emplacement : l'interface floutée en fond, pour qu'on devine le
           produit sans promettre une vidéo qui n'existe pas encore. Opacité
           remontée depuis que la capture de l'éditeur est en thème sombre :
           à 30 %, du sombre sur du noir donnait un écran éteint. */
        <div className="absolute inset-0">
          <div
            aria-hidden
            className="absolute inset-0 scale-110 bg-cover bg-center opacity-70 blur-[14px]"
            style={{ backgroundImage: 'url(/examples/editeur-fond.jpg)' }}
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/40 to-black/70" />
          <button
            type="button"
            onClick={() => setNote(true)}
            aria-label={etiquette(note ? fr.vsl.bientot : fr.vsl.cue)}
            className="absolute inset-0 z-20 grid place-items-center transition-colors hover:bg-white/[0.04]"
          >
            {/* La note prend la place de la légende, elle ne se pose pas
                dessus : à 390 px, un bandeau flottant recouvrait le bouton
                de lecture — vérifié à l'image. */}
            <Pastille cue={note ? fr.vsl.bientot : fr.vsl.cue} note={note} />
          </button>
        </div>
      )}
    </LaptopFrame>
  );
}

/** Le bouton de lecture et sa ligne de légende. Le battement reste très lent
 *  et ne touche ni la couleur ni l'opacité : il attire l'œil sans clignoter,
 *  et il est coupé net si la personne a demandé moins d'animations. */
function Pastille({ cue, note = false }: { cue: string | null; note?: boolean }) {
  return (
    <span className="grid place-items-center gap-3 text-center">
      <span className="pouls-lecture grid size-16 place-items-center rounded-full bg-accent text-on-accent sm:size-[4.5rem]">
        <Play aria-hidden className="size-7 translate-x-[2px]" fill="currentColor" />
      </span>
      {cue && (
        <span
          role={note ? 'status' : undefined}
          className={
            note
              ? 'rounded-full border border-white/10 bg-black/70 px-3.5 py-1.5 text-[12.5px] font-medium text-white/85 backdrop-blur'
              : 'text-[13px] font-medium text-white/80'
          }
        >
          {cue}
        </span>
      )}
    </span>
  );
}
