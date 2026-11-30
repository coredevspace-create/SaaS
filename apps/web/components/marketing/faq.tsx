import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { fr } from '@/messages/fr';
import { Section, SectionHeading } from './section';

export function Faq() {
  return (
    <Section id="faq" aria-labelledby="faq-title">
      <SectionHeading id="faq-title" eyebrow={fr.faq.eyebrow} titleStart={fr.faq.title} />
      <Accordion type="single" collapsible className="mx-auto mt-12 max-w-3xl border-t border-line">
        {fr.faq.items.map((it, i) => (
          <AccordionItem key={it.q} value={`q${i}`}>
            <AccordionTrigger>{it.q}</AccordionTrigger>
            <AccordionContent>{it.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Section>
  );
}
