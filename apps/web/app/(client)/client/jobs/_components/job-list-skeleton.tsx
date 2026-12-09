import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function JobCardSkeletonList({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-4 w-20 rounded-none" />
              <Skeleton className="h-4 w-16 rounded-none" />
              <Skeleton className="h-4 w-24 rounded-none" />
            </div>
            <div className="flex items-center gap-1">
              <Skeleton className="size-8 rounded-none" />
              <Skeleton className="size-8 rounded-none" />
            </div>
          </div>

          <Skeleton className="h-5 w-2/3 rounded-none" />

          <div className="flex items-center gap-3">
            <Skeleton className="h-4 w-28 rounded-none" />
            <Skeleton className="h-4 w-24 rounded-none" />
            <Skeleton className="h-4 w-28 rounded-none" />
          </div>

          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-full rounded-none" />
            <Skeleton className="h-3.5 w-4/5 rounded-none" />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#090a0c]/12 pt-2 dark:border-white/10">
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-5 w-16 rounded-none" />
              <Skeleton className="h-5 w-20 rounded-none" />
              <Skeleton className="h-5 w-14 rounded-none" />
            </div>
            <Skeleton className="h-8 w-24 rounded-none" />
          </div>
        </div>
      ))}
    </>
  );
}
