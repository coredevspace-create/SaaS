import Link from 'next/link';
import { AnimatedTitle } from '@/components/animated-title';
import { ArrowIcon, Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';

/**
 * Le héros, et rien d'autre : eyebrow, titre, sous-titre, deux boutons.
 *
 * `min-h` à 80 % de la hauteur d'écran sur grand écran — pas 100 % : à 100,
 * le haut de la section suivante ne dépasse jamais, et rien n'indique au
 * visiteur qu'il y a une suite. 80 % laisse apparaître le bord de l'écran Mac
 * en dessous, ce qui est exactement l'invitation à faire défiler.
 *
 * Les `dvh` plutôt que `vh` : sur mobile, `vh` compte la barre d'adresse comme
 * si elle n'existait pas, et le bouton principal passe sous le pli.
 */
export function Hero() {
  const h = fr.hero;
  return (
    <section className="fade-edges relative flex flex-col justify-center overflow-hidden px-4 py-24 text-center sm:px-6 md:min-h-[80dvh] md:py-32">
      {/* Halo unique, orange, centré derrière l'écran : la lumière vient du
          contenu, pas des bords. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-1/2 left-1/2 size-[46rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,107,26,0.16),transparent_62%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-5xl">
        <p className="eyebrow mb-5">{h.eyebrow}</p>
        <AnimatedTitle
          className="h1 text-balance"
          parts={[{ text: h.titleStart }, { text: h.titleEnd, gradient: true }]}
        />
        <p className="lead mx-auto mt-6 max-w-2xl text-pretty">{h.lead}</p>

        <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Button asChild size="cinema" className="w-full sm:w-auto">
            <Link href="/start">
              {h.cta} <ArrowIcon />
            </Link>
          </Button>
          <Button asChild variant="secondary" size="cinema" className="w-full sm:w-auto">
            <a href="#exemples">{h.secondary}</a>
          </Button>
        </div>
      </div>
    </section>
  );
}
