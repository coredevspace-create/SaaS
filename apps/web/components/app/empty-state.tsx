import { cn } from '@/lib/utils';

/**
 * L'état vide d'un écran.
 *
 * Il ne dit pas « aucun élément » : il dit ce qu'on peut faire, et porte le
 * bouton qui le fait. Un écran vide sans action est une impasse — la personne
 * ne sait pas si elle doit attendre, cliquer ailleurs, ou si c'est cassé.
 */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  title: string;
  text: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-2xl border border-dashed border-line-strong/60 px-6 py-14 text-center', className)}>
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
        <Icon aria-hidden className="size-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{text}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}
