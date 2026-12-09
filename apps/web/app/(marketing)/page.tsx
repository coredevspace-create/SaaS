import Link from 'next/link';
import { Faq } from '@/components/marketing/faq';
import { GalleryRail } from '@/components/marketing/gallery';
import { Hero } from '@/components/marketing/hero';
import { HowItWorks } from '@/components/marketing/how-it-works';
import { Pricing } from '@/components/marketing/pricing';
import { Section, SectionHeading } from '@/components/marketing/section';
import { Stats } from '@/components/marketing/stats';
import { StoryWall } from '@/components/marketing/story-wall';
import { VslSection } from '@/components/marketing/vsl-section';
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
      {/* Le mur est passé en `children` : il reste un composant serveur,
          donc rendu une fois en HTML et jamais hydraté. */}
      <VslSection mur={<StoryWall />} />

      <Stats />
      <HowItWorks />

      {/* `overflow-x: clip` et pas `hidden` : `hidden` ferait de la section un
          conteneur de défilement, ce qui casserait le `scroll-mt` de l'ancre
          et le `position: sticky` d'un éventuel parent. `clip` rogne sans
          rien rendre défilable — c'est ce qui empêche les téléphones des
          bords d'allonger la page. */}
      <section id="exemples" aria-labelledby="exemples-title" className="scroll-mt-16 overflow-x-clip py-20 sm:py-28">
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
          <div className="absolute top-0 left-1/2 size-[34rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(255_107_26/0.10),transparent_65%)] blur-3xl" />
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
