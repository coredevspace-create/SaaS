import Link from 'next/link';
import { AnimatedTitle } from '@/components/animated-title';
import { ArrowIcon, Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';
import { VslScreen } from './vsl-screen';

export function Hero() {
  const h = fr.hero;
  return (
    <section className="fade-edges relative overflow-hidden px-4 pt-24 pb-16 text-center sm:px-6 sm:pt-32 sm:pb-24">
      {/* Halo unique, cramoisi, centré derrière l'écran : la lumière vient du
          contenu, pas des bords. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-32 left-1/2 size-[46rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(224,20,74,0.16),transparent_62%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-5xl">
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

      <div className="mx-auto mt-16 max-w-4xl px-2">
        <VslScreen />
      </div>
    </section>
  );
}
