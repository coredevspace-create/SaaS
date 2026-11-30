import { cn } from '@/lib/utils';

/**
 * Cadre de téléphone 9:16 pour présenter une vidéo. Purement décoratif : le
 * contenu (vidéo, image) est passé en enfant et garde sa propre accessibilité.
 */
export function PhoneMockup({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'relative mx-auto w-full max-w-[18rem] rounded-[2.6rem] border border-line-strong bg-fg p-2.5 dark:bg-surface',
        className,
      )}
    >
      <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] bg-surface">
        {children}
        <div aria-hidden className="absolute top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full bg-fg dark:bg-black" />
      </div>
    </div>
  );
}
