import type { Metadata } from 'next';
import { Check, CircleCheck, Clock3, TriangleAlert } from 'lucide-react';
import { AnimatedTitle } from '@/components/animated-title';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { BrowserMockup } from '@/components/ui/browser-mockup';
import { ArrowIcon, Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GradientText } from '@/components/ui/gradient-text';
import { FieldError, FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { PhoneMockup } from '@/components/ui/phone-mockup';
import { Skeleton } from '@/components/ui/skeleton';
import { PillsDemo } from './pills-demo';

export const metadata: Metadata = { title: 'Styleguide', robots: { index: false } };

const SWATCHES = [
  'bg', 'surface', 'raised', 'fg', 'muted', 'subtle', 'accent', 'accent-ink', 'accent-soft',
  'teal', 'teal-soft', 'gain', 'gain-soft', 'warn', 'warn-soft',
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5 border-t border-line py-10">
      <h2 className="eyebrow">{title}</h2>
      {children}
    </section>
  );
}

export default function Styleguide() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>

      <Section title="Typographie">
        <AnimatedTitle className="h1" parts={[{ text: "Ton idée d'histoire," }, { text: 'une vidéo animée en 10 minutes.', gradient: true }]} />
        <h2 className="h2">
          Trois étapes, <GradientText>zéro logiciel 3D.</GradientText>
        </h2>
        <h3 className="h3">Titre de carte en 600, 18 px</h3>
        <p className="lead max-w-xl">Corps de texte en 16 px, interligne 1,6, couleur atténuée. Phrases courtes, tutoiement.</p>
        <p className="text-xs text-subtle">Petite mention en couleur subtle.</p>
      </Section>

      <Section title="Couleurs">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {SWATCHES.map((s) => (
            <div key={s} className="space-y-1.5">
              <div className="h-14 rounded-xl border border-line" style={{ background: `rgb(var(--${s}))` }} />
              <code className="text-xs text-muted">{s}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Boutons">
        <div className="flex flex-wrap items-center gap-3">
          <Button arrow>Créer ma première vidéo</Button>
          <Button variant="secondary">Voir un exemple</Button>
          <Button variant="link">Lien texte</Button>
          <Button size="sm">Commencer</Button>
          <Button variant="danger" size="md">Supprimer</Button>
          <Button disabled>Désactivé</Button>
          <Button asChild variant="secondary" size="md">
            <a href="#">
              En lien <ArrowIcon />
            </a>
          </Button>
        </div>
      </Section>

      <Section title="Pilules">
        <PillsDemo />
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge tone="accent" label>Recommandé</Badge>
          <Badge tone="teal" label>Nouveau</Badge>
          <Badge tone="gain"><CircleCheck aria-hidden /> Prête</Badge>
          <Badge tone="warn"><Clock3 aria-hidden /> En file</Badge>
          <Badge tone="accent"><TriangleAlert aria-hidden /> Échec</Badge>
          <Badge>Brouillon</Badge>
        </div>
      </Section>

      <Section title="Cartes et champs">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card interactive className="p-6">
            <h3 className="h3">Carte interactive</h3>
            <p className="mt-1 text-sm text-muted">Bordure fine, aucune ombre ; la bordure se renforce au survol.</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex gap-2"><Check aria-hidden className="size-4 text-gain" /> Sans engagement</li>
              <li className="flex gap-2"><Check aria-hidden className="size-4 text-gain" /> Résiliable en deux clics</li>
            </ul>
          </Card>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sg-email">Email</Label>
              <Input id="sg-email" type="email" placeholder="toi@exemple.fr" />
              <FieldHint>On t'envoie un lien de connexion.</FieldHint>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sg-idea">Idée</Label>
              <Textarea id="sg-idea" aria-invalid placeholder="Une phrase suffit." />
              <FieldError>L'idée est trop courte.</FieldError>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-24 w-40" />
          <Skeleton className="h-24 flex-1" />
        </div>
      </Section>

      <Section title="Accordéon">
        <Accordion type="single" collapsible className="max-w-2xl">
          <AccordionItem value="a">
            <AccordionTrigger>Combien coûte une vidéo ?</AccordionTrigger>
            <AccordionContent>1 crédit par tranche de 30 secondes.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger>Mes vidéos m'appartiennent ?</AccordionTrigger>
            <AccordionContent>Oui.</AccordionContent>
          </AccordionItem>
        </Accordion>
      </Section>

      <Section title="Maquettes">
        <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-[18rem_1fr]">
          <PhoneMockup>
            <div className="flex h-full items-center justify-center text-sm text-muted">Vidéo 9:16</div>
          </PhoneMockup>
          <BrowserMockup url="storybloc.app/app/projets/exemple" note="Données d'exemple">
            <div className="flex h-64 items-center justify-center text-sm text-muted">Capture de l'interface</div>
          </BrowserMockup>
        </div>
      </Section>
    </main>
  );
}
