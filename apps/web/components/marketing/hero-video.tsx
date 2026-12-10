'use client';

import { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { PhoneUi } from '@/components/marketing/phone-ui';
import type { HeroDemo } from '@/lib/marketing';
import { fr } from '@/messages/fr';

/**
 * L'intérieur du téléphone de droite : la vidéo, et l'interface posée dessus.
 *
 * Ce fichier est chargé SÉPARÉMENT, par import dynamique, et seulement quand
 * le héros entre à l'écran. C'est volontaire : le titre doit rester l'élément
 * le plus lourd du premier rendu, et rien de ce qui est ici — la balise
 * vidéo, le calque TikTok, ses six icônes — n'a besoin d'exister avant que
 * quelqu'un regarde le haut de la page.
 *
 * `preload="none"` : même monté, le lecteur ne télécharge rien tant qu'on ne
 * lui demande pas de jouer. C'est l'appel à `play()`, déclenché par la phase
 * « vidéo » de la séquence, qui lance le téléchargement.
 */
export default function HeroVideo({
  demo,
  joue,
  anime,
}: {
  /** La paire idée → vidéo en cours. `null` : aucune vidéo fournie. */
  demo: HeroDemo | null;
  /** La séquence est arrivée à l'étape « vidéo ». */
  joue: boolean;
  /** `false` sous prefers-reduced-motion : on montre l'affiche, pas la vidéo. */
  anime: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const d = fr.hero.demo;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (joue && anime) {
      // `play()` rend une promesse qui est rejetée si le navigateur refuse
      // (onglet en arrière-plan, économie de données). Ce n'est pas une
      // erreur à remonter : l'affiche reste, et c'est un état acceptable.
      void v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [joue, anime]);

  /* Aucune vidéo déposée : une affiche sombre et un bouton de lecture. Pas
     de fausse vidéo, pas de faux compteurs — le bouton est le seul élément
     de ces deux téléphones qui reste annoncé aux lecteurs d'écran, puisque
     c'est la seule chose qu'on puisse y faire. */
  if (!demo) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_50%_0%,#26262c,#0c0c0f_72%)]">
        <span className="flex flex-col items-center gap-3 px-4 text-center">
          <button
            type="button"
            aria-label={d.lire}
            disabled
            className="grid size-12 place-items-center rounded-full bg-accent/90 text-on-accent disabled:cursor-default"
          >
            <Play aria-hidden className="ml-0.5 size-5 fill-current" />
          </button>
          <span className="text-[11px] leading-snug font-medium text-white/60">{d.bientot}</span>
        </span>
      </span>
    );
  }

  return (
    <>
      <video
        ref={video}
        src={demo.videoSrc}
        poster={demo.poster}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden
        tabIndex={-1}
        className="absolute inset-0 size-full object-cover"
      />
      {/* Les compteurs ne s'affichent que si `stats` a été relevé sur la
          vraie publication : sans eux, PhoneUi laisse les icônes nues. */}
      <PhoneUi infos={demo.stats ?? {}} centre={anime && joue} etiquette={d.etiquette} />
    </>
  );
}
