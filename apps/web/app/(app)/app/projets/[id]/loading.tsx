import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement du storyboard…</span>
      <Skeleton className="mb-5 h-8 w-64" />
      <div className="grid gap-8 lg:grid-cols-[minmax(16rem,22rem)_1fr_minmax(18rem,24rem)]">
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
        <Skeleton className="mx-auto aspect-[9/16] w-full max-w-[19rem] rounded-2xl" />
        <div className="hidden space-y-4 lg:block">
          <Skeleton className="h-24" />
          <Skeleton className="h-11" />
          <Skeleton className="h-20" />
        </div>
      </div>
    </div>
  );
}
