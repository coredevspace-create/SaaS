import { HeaderSkeleton, PageSkeleton } from '@/components/app/page-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <div className="mb-6 flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-60 max-w-[55%]" />
        <Skeleton className="h-10 w-44 rounded-xl" />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    </PageSkeleton>
  );
}
