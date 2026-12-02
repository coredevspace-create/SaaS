import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { HOW_IT_WORKS_IMAGES } from '@/lib/marketing';
import { fr } from '@/messages/fr';
import { Section, SectionHeading } from './section';

/**
 * Emplacement affiché tant que l'image de l'étape n'a pas été déposée.
 *
 * `next/image` sur un fichier absent produit une image cassée en production ;
 * on préfère un dégradé sombre numéroté, qui ne ment pas et ne casse pas la
 * mise en page. Le jour où le .webp arrive dans public/how-it-works/, il
 * remplace l'emplacement sans toucher au code.
 */
function StepPlaceholder({ step }: { step: number }) {
  return (
    <div
      aria-hidden
      className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_50%_0%,rgb(var(--raised)),rgb(var(--bg)))]"
    >
      <span className="text-5xl font-bold text-white/10 tabular-nums">0{step}</span>
    </div>
  );
}

/**
 * L'image existe-t-elle vraiment dans public/ ?
 *
 * Composant serveur : on peut regarder le disque. Sans ce contrôle, next/image
 * rend un <img> dont la source renvoie 404, et le navigateur superpose son
 * icône d'image cassée à l'emplacement — soit exactement ce qu'on voulait
 * éviter.
 */
const present = (src: string) => existsSync(join(process.cwd(), 'public', src));

export function HowItWorks() {
  const h = fr.how;
  return (
    <Section id="comment" aria-labelledby="comment-title" className="fade-edges relative">
      <SectionHeading id="comment-title" eyebrow={h.eyebrow} titleStart={h.titleStart} titleEnd={h.titleEnd} lead={h.lead} />
      <ol className="mx-auto mt-14 grid max-w-6xl gap-6 md:grid-cols-3">
        {h.steps.map((s, i) => {
          const img = HOW_IT_WORKS_IMAGES[i]!;
          return (
            <li key={s.title} className="group">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-line bg-surface">
                {present(img.src) ? (
                  <Image
                    src={img.src}
                    alt={img.alt}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                ) : (
                  <StepPlaceholder step={img.step} />
                )}
              </div>
              <h3 className="h3 mt-5">{s.title}</h3>
              <p className="mt-1.5 text-[15px] text-muted">{s.text}</p>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
