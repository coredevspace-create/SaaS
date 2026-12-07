'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { VslScreen } from './vsl-screen';
import { ArrowIcon, Button } from '@/components/ui/button';
import { GradientText } from '@/components/ui/gradient-text';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

/**
 * La section de la vidéo de présentation : le portable devant un mur
 * d'histoires qui défile.
 *
 * Le mur est un décor, et il se comporte comme tel :
 *   · il s'arrête quand la section n'est pas à l'écran — rien ne justifie de
 *     faire tourner cinq animations sous une section qu'on a dépassée ;
 *   · il s'arrête ET s'assombrit pendant la lecture, puis reprend à la pause
 *     ou à la fin : un décor qui bouge derrière une vidéo qu'on regarde tire
 *     l'œil exactement là où il ne faut pas ;
 *   · il ne défile pas du tout si la personne a demandé moins d'animations —
 *     la règle globale de `prefers-reduced-motion` ramène l'animation à son
 *     état final, et comme le contenu est dupliqué, cet état final est un mur
 *     complet et immobile.
 *
 * L'observateur d'intersection est ici, et pas dans le mur : c'est la section
 * entière qu'on observe, portable compris, et c'est elle qui sait si la vidéo
 * est en train d'être lue.
 */
export function VslSection({ mur }: { mur: React.ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const [vue, setVue] = useState(false);
  const [lecture, setLecture] = useState(false);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setVue(Boolean(e?.isIntersecting)), { rootMargin: '140px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section
      ref={section}
      aria-labelledby="vsl-title"
      /* `overflow-x: clip` : les rangées du mur sont plus larges que la
         fenêtre par construction. Sans ça, elles allongeraient la page et
         feraient apparaître une barre de défilement horizontale. */
      className="relative overflow-x-clip px-4 pt-10 pb-20 sm:px-6 sm:pt-16 sm:pb-28"
    >
      {/* `z-0` et non `-z-10` : `body` porte un fond opaque, et tout
          z-index négatif passerait DERRIÈRE ce fond — le mur était
          parfaitement invisible, vérifié à l'image. Le contenu repasse
          devant par `z-10`.

          `content-visibility: auto` : tant que la section n'est pas à
          l'écran, le navigateur ne calcule ni ne peint les soixante-dix
          cartes. La taille est connue d'avance (le mur est en absolu sur
          toute la section), donc rien ne bouge quand elles arrivent. */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 z-0 overflow-hidden [content-visibility:auto]',
          (!vue || lecture) && 'mur-gele',
        )}
      >
        {mur}
      </div>

      {/* Les voiles qui ramènent le mur à l'état de décor : un dégradé radial
          qui l'efface autour du portable, et un fondu sur les quatre bords
          pour qu'il n'ait ni début ni fin visibles. Ce sont des calques de la
          couleur de fond plutôt qu'un `mask-image` : le masque, lui,
          s'appliquerait aussi au portable et au bouton. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[radial-gradient(34%_40%_at_50%_50%,rgb(var(--bg))_0%,rgb(var(--bg)/0.72)_52%,transparent_82%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(var(--bg))_0%,rgb(var(--bg)/0)_11%,rgb(var(--bg)/0)_89%,rgb(var(--bg))_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(var(--bg))_0%,rgb(var(--bg)/0)_12%,rgb(var(--bg)/0)_88%,rgb(var(--bg))_100%)]" />
        {/* Pendant la lecture, un cran de plus. */}
        <div
          className={cn(
            'absolute inset-0 bg-bg transition-opacity duration-500 motion-reduce:transition-none',
            lecture ? 'opacity-60' : 'opacity-0',
          )}
        />
      </div>

      <h2 id="vsl-title" className="h2 relative z-10 text-center text-balance">
        {fr.vsl.titleStart} <GradientText>{fr.vsl.titleEnd}</GradientText>
      </h2>

      {/* Le portable, devant le mur. Il monte à 43 rem sur grand écran, soit
          environ 60 % de la largeur du contenu — la source fait 646 px, on
          l'agrandit donc de 7 %, ce qui ne se voit pas, là où 50 % ramollirait
          le clavier. Sur téléphone, il prend toute la largeur utile. */}
      <div className="relative z-10 mx-auto mt-10 max-w-5xl sm:mt-14">
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[115%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(255_107_26/0.16),rgb(255_107_26/0.05)_38%,transparent_64%)] blur-2xl"
        />
        <VslScreen className="relative sm:max-w-[43rem]" onEtat={setLecture} />
      </div>

      <div className="relative z-10 mt-12 flex flex-col items-center gap-4 sm:mt-14">
        <Button asChild>
          <Link href="/start">
            {fr.vsl.cta} <ArrowIcon />
          </Link>
        </Button>
        {/* Deux promesses, et les deux sont tenues par les tarifs actuels. */}
        <p className="text-[13px] text-subtle">{fr.vsl.rassurance}</p>
      </div>
    </section>
  );
}
