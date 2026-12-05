import { HeaderSkeleton, PageSkeleton } from '@/components/app/page-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <Skeleton className="h-28 rounded-2xl" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="mt-6 h-56 rounded-2xl" />
    </PageSkeleton>
  );
}
