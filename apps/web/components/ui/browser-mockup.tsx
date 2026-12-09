import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Fausse fenêtre de navigateur qui encadre une capture de l'interface. */
export function BrowserMockup({
  url,
  note,
  className,
  children,
}: {
  url: string;
  /** Mention de transparence sous la fenêtre, ex. « Données d'exemple ». */
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <figure className={cn('w-full min-w-0', className)}>
      <div className="overflow-hidden rounded-2xl border border-line bg-raised">
        <div className="flex h-10 items-center gap-3 border-b border-line bg-surface px-4">
          <div aria-hidden className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-fg/15" />
            <span className="size-2.5 rounded-full bg-fg/15" />
            <span className="size-2.5 rounded-full bg-fg/15" />
          </div>
          <div className="mx-auto flex h-6 min-w-0 max-w-sm flex-1 items-center justify-center gap-1.5 rounded-md bg-fg/5 px-3 text-xs text-muted">
            <Lock aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{url}</span>
          </div>
          <span aria-hidden className="w-10" />
        </div>
        {children}
      </div>
      {note && <figcaption className="mt-3 text-center text-xs text-subtle">{note}</figcaption>}
    </figure>
  );
}
