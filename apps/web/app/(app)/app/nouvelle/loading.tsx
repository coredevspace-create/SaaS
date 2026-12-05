import { HeaderSkeleton, PageSkeleton } from '@/components/app/page-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <Skeleton className="h-36 rounded-2xl" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="mt-6 h-12 w-56 rounded-xl" />
    </PageSkeleton>
  );
}
