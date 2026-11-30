import Link from 'next/link';
import { Check } from 'lucide-react';
import { AnimatedTitle } from '@/components/animated-title';
import { ArrowIcon, Button } from '@/components/ui/button';
import { PhoneMockup } from '@/components/ui/phone-mockup';
import { EXAMPLE_VIDEO } from '@/lib/demo-data';
import { fr } from '@/messages/fr';
import { HeroVideo } from './hero-video';

export function Hero() {
  const h = fr.hero;
  return (
    <section className="relative overflow-hidden px-4 pt-28 pb-20 sm:px-6 sm:pt-36 sm:pb-28">
      {/* Halos : turquoise à gauche, rose à droite. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-10 -left-40 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(37,244,238,0.13),transparent_65%)] blur-3xl" />
        <div className="absolute top-24 -right-40 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(254,44,85,0.12),transparent_65%)] blur-3xl" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="text-center lg:text-left">
          <AnimatedTitle
            className="h1 text-balance"
            parts={[{ text: h.titleStart }, { text: h.titleEnd, gradient: true }]}
          />
          <p className="lead mx-auto mt-6 max-w-xl text-pretty lg:mx-0">{h.lead}</p>

          <ul className="mt-7 flex flex-wrap justify-center gap-2 lg:justify-start">
            {h.reassurance.map((r) => (
              <li key={r} className="inline-flex items-center gap-2 rounded-xl border border-line bg-raised/80 px-3 py-2 text-[13px] font-medium">
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-gain-soft text-gain">
                  <Check aria-hidden className="size-3" strokeWidth={3} />
                </span>
                {r}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Button asChild className="w-full sm:w-auto">
              <Link href="/connexion?next=/app/nouvelle">
                {h.cta} <ArrowIcon />
              </Link>
            </Button>
            <Button asChild variant="secondary" className="w-full sm:w-auto">
              <a href="#exemples">{h.secondary}</a>
            </Button>
          </div>
        </div>

        <div className="relative">
          <PhoneMockup className="max-w-[17rem] sm:max-w-[19rem]">
            <HeroVideo src={EXAMPLE_VIDEO.src} poster={EXAMPLE_VIDEO.poster} label={h.videoLabel} autoplay={EXAMPLE_VIDEO.autoplay} />
          </PhoneMockup>
          <p className="mt-4 text-center text-xs text-subtle">{h.videoNote}</p>
        </div>
      </div>

      <div aria-hidden className="fade-rule absolute inset-x-0 bottom-0" />
    </section>
  );
}
