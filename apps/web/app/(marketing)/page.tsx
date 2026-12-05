import Link from 'next/link';
import { Faq } from '@/components/marketing/faq';
import { GalleryRail } from '@/components/marketing/gallery';
import { Hero } from '@/components/marketing/hero';
import { HowItWorks } from '@/components/marketing/how-it-works';
import { Pricing } from '@/components/marketing/pricing';
import { Section, SectionHeading } from '@/components/marketing/section';
import { Stats } from '@/components/marketing/stats';
import { VslScreen } from '@/components/marketing/vsl-screen';
import { ArrowIcon, Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';

export default function Landing() {
  return (
    <>
      <Hero />

      {/* La vidéo de présentation n'est plus dans le héros : elle a sa propre
          section, avec de l'air au-dessus. Un héros qui porte déjà un écran
          Mac ne tient pas dans une hauteur d'écran, et le bouton principal
          passe sous le pli. */}
      <section aria-labelledby="vsl-title" className="px-4 pt-10 pb-20 sm:px-6 sm:pt-16 sm:pb-28">
        <h2 id="vsl-title" className="h2 text-center text-balance">
          {fr.vsl.title}
        </h2>
        <div className="mx-auto mt-10 max-w-4xl px-2 sm:mt-14">
          <VslScreen />
        </div>
      </section>

      <Stats />
      <HowItWorks />

      <section id="exemples" aria-labelledby="exemples-title" className="scroll-mt-16 py-20 sm:py-28">
        <SectionHeading
          id="exemples-title"
          eyebrow={fr.gallery.eyebrow}
          titleStart={fr.gallery.titleStart}
          titleEnd={fr.gallery.titleEnd}
          lead={fr.gallery.lead}
          className="px-4"
        />
        <div className="mt-12">
          <GalleryRail />
        </div>
      </section>

      <Section id="tarifs" aria-labelledby="tarifs-title">
        <SectionHeading
          id="tarifs-title"
          eyebrow={fr.pricing.eyebrow}
          titleStart={fr.pricing.titleStart}
          titleEnd={fr.pricing.titleEnd}
          lead={fr.pricing.lead}
        />
        <Pricing />
      </Section>

      <Faq />

      <Section className="relative overflow-hidden border-t border-line text-center">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/2 size-[34rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(254,44,85,0.10),transparent_65%)] blur-3xl" />
        </div>
        <SectionHeading titleStart={fr.finalCta.titleStart} titleEnd={fr.finalCta.titleEnd} lead={fr.finalCta.lead} />
        <Button asChild className="mt-8">
          <Link href="/connexion?next=/app/nouvelle">
            {fr.finalCta.cta} <ArrowIcon />
          </Link>
        </Button>
      </Section>
    </>
  );
}
