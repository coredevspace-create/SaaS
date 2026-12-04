import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GradientText } from '@/components/ui/gradient-text';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Section, SectionHeading } from '@/components/marketing/section';
import { getAffiliateSettings, euros, pourcent } from '@/lib/data/affiliation';
import { fr, t } from '@/messages/fr';
import { reglesDu } from '../../(app)/app/affiliation/page';

const P = fr.affiliatePublic;

export const metadata: Metadata = {
  title: P.title,
  description: 'Partage Storybloc et touche une commission sur les abonnements des créateurs venus par ton lien.',
};

/**
 * Page publique du programme. Les chiffres annoncés (taux, fenêtre, délais)
 * viennent des RÉGLAGES EN BASE, pas d'un texte figé : changer le taux dans
 * l'administration change aussi la promesse faite ici. Deux endroits qui
 * disent des taux différents, c'est une réclamation assurée.
 */
export default async function AffiliationPubliquePage() {
  const s = await getAffiliateSettings();
  const vars = {
    rate: pourcent(s.default_rate),
    months: s.commission_months,
    window: s.attribution_window_days,
    hold: s.hold_days,
    min: euros(s.min_payout_cents),
  };

  return (
    <>
      <Section className="pb-10 text-center">
        <p className="eyebrow mb-3">{P.eyebrow}</p>
        <h1 className="h1 mx-auto max-w-3xl text-balance">
          {P.titleStart} <GradientText>{t(P.titleEnd, vars)}</GradientText>
        </h1>
        <p className="lead mx-auto mt-5 max-w-xl text-pretty">{t(P.lead, vars)}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="cinema">
            <Link href="/app/affiliation">{P.cta}</Link>
          </Button>
          <Button asChild size="cinema" variant="secondary">
            <Link href="/#tarifs">{P.ctaSecondary}</Link>
          </Button>
        </div>
      </Section>

      <Section className="py-14">
        <SectionHeading titleStart={P.stepsTitle} />
        <ol className="mx-auto mt-12 grid max-w-5xl gap-5 sm:grid-cols-3">
          {P.steps.map((e, i) => (
            <li key={e.title}>
              <Card className="h-full p-6">
                <span aria-hidden className="text-sm font-bold text-accent tabular-nums">0{i + 1}</span>
                <h3 className="mt-2 text-lg font-bold tracking-tight">{e.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{e.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section className="py-14">
        <SectionHeading titleStart={P.rulesTitle} />
        <Card className="mx-auto mt-10 max-w-2xl p-6 sm:p-8">
          <ul className="space-y-3 text-[14.5px] leading-relaxed text-muted">
            {reglesDu(s).map((r) => (
              <li key={r} className="flex gap-3">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                {r}
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Section className="py-14">
        <SectionHeading titleStart={P.faqTitle} />
        <Accordion type="single" collapsible className="mx-auto mt-10 max-w-2xl border-t border-line">
          {P.faq.map((f, i) => (
            <AccordionItem key={f.q} value={`q${i}`}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent>{t(f.a, vars)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <div className="mt-12 text-center">
          <Button asChild size="cinema">
            <Link href="/app/affiliation">{P.cta}</Link>
          </Button>
        </div>
      </Section>
    </>
  );
}
