import { cn } from '@/lib/utils';

export interface TitlePart {
  text: string;
  /** Fin de phrase en italique dégradé. */
  gradient?: boolean;
}

/**
 * Titre qui apparaît mot par mot (décalage de 60 ms, léger glissement vers le
 * haut). Le titre complet est dans un `sr-only` ; la version animée est
 * masquée aux lecteurs d'écran, qui ne lisent pas une suite de mots détachés.
 *
 * En CSS pur, pas en framer-motion : l'animation démarre au premier affichage,
 * sans attendre l'hydratation. Avec du JS, le H1 restait invisible jusqu'au
 * chargement des scripts et le LCP mobile passait de ~1 s à 3,5 s
 * (mesuré au Lighthouse). `prefers-reduced-motion` coupe l'animation (globals.css).
 */
export function AnimatedTitle({
  parts,
  as: Tag = 'h1',
  className,
}: {
  parts: TitlePart[];
  as?: 'h1' | 'h2';
  className?: string;
}) {
  let i = 0;
  return (
    <Tag className={cn(className)}>
      <span className="sr-only">{parts.map((p) => p.text).join(' ')}</span>
      <span aria-hidden>
        {parts.map((p, pi) => (
          <span key={pi}>
            {p.text.split(' ').map((w, wi, arr) => {
              const n = i++;
              const last = wi === arr.length - 1 && pi === parts.length - 1;
              return (
                <span key={wi}>
                  {/* Dégradé posé sur chaque mot : un parent en background-clip:text
                      perd le texte de ses enfants transformés dans Chrome. */}
                  <span
                    className={cn('inline-block', p.gradient ? 'text-gradient-live word-in-gradient' : 'animate-word-in')}
                    style={{ animationDelay: `${n * 60}ms` }}
                  >
                    {w}
                  </span>
                  {last ? '' : ' '}
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </Tag>
  );
}
