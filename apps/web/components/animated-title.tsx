'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface TitlePart {
  text: string;
  /** Fin de phrase en italique dégradé. */
  gradient?: boolean;
}

/**
 * Titre qui apparaît mot par mot. Le titre complet est dans un `sr-only` ; la
 * version animée est masquée aux lecteurs d'écran, qui ne lisent donc pas une
 * suite de mots détachés.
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
  const reduce = useReducedMotion();
  let i = 0;
  return (
    <Tag className={cn(className)}>
      <span className="sr-only">{parts.map((p) => p.text).join(' ')}</span>
      <span aria-hidden>
        {parts.map((p, pi) => (
          <span key={pi} className={p.gradient ? 'text-gradient-live' : undefined}>
            {p.text.split(' ').map((w, wi, arr) => {
              const n = i++;
              return (
                <motion.span
                  key={wi}
                  className="inline-block"
                  initial={reduce ? false : { opacity: 0, y: '0.35em' }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: n * 0.06, duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
                >
                  {w}
                  {wi < arr.length - 1 || pi < parts.length - 1 ? ' ' : ''}
                </motion.span>
              );
            })}
          </span>
        ))}
      </span>
    </Tag>
  );
}
