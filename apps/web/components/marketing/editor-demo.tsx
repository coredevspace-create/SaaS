import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { Check } from 'lucide-react';
import { MacFrame } from '@/components/ui/mac-frame';
import { fr } from '@/messages/fr';
import { Section, SectionHeading } from './section';

/**
 * Démo de l'éditeur : une capture de la vraie interface (page
 * /app/projets/[id] rendue avec les données d'exemple), posée dans le même
 * châssis façon portable que la VSL.
 *
 * La capture est en THÈME SOMBRE : en clair, elle faisait un trou de lumière
 * au milieu d'une page noire. Régénérer : voir tests/README.md.
 */
const SHOT = '/examples/editeur.png';

export function EditorDemo() {
  const e = fr.editor;
  // Évalué au build : tant que la capture n'existe pas, on montre un cadre vide
  // plutôt qu'une image cassée.
  const hasShot = existsSync(join(process.cwd(), 'public', SHOT));
  return (
    <Section aria-labelledby="editeur-title" className="bg-surface/60">
      <SectionHeading id="editeur-title" eyebrow={e.eyebrow} titleStart={e.titleStart} titleEnd={e.titleEnd} lead={e.lead} />
      <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium">
        {e.points.map((p) => (
          <li key={p} className="inline-flex items-center gap-2">
            <Check aria-hidden className="size-4 text-gain" strokeWidth={2.5} /> {p}
          </li>
        ))}
      </ul>
      <figure className="mx-auto mt-12 w-full max-w-4xl min-w-0">
        <MacFrame model="book" aspect="aspect-[16/10]">
          {hasShot ? (
            <Image
              src={SHOT}
              alt="L'éditeur de storyboard : la liste des scènes à gauche, l'aperçu vertical au centre, les réglages de la scène à droite."
              width={2880}
              height={1800}
              sizes="(max-width: 1100px) 100vw, 1024px"
              className="size-full object-cover"
            />
          ) : (
            <div className="grid size-full place-items-center text-sm text-muted">Capture de l'éditeur à venir</div>
          )}
        </MacFrame>
        <figcaption className="mt-4 text-center text-xs text-subtle">{e.note}</figcaption>
      </figure>
    </Section>
  );
}
