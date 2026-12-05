import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

const DISPUTE_TAB_WIDTHS = ["w-20", "w-28", "w-24", "w-24", "w-20", "w-20"] as const;

export function DisputeCardSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="space-y-3.5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
        >
          {/* Row 1: Case badges & Escrow amount */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-none" />
              <Skeleton className="h-5 w-28 rounded-none" />
              <Skeleton className="h-5 w-24 rounded-none" />
              <Skeleton className="h-4 w-20 rounded-none" />
            </div>
            <div className="flex flex-col items-end gap-1">
              <Skeleton className="h-5 w-20 rounded-none" />
              <Skeleton className="h-3 w-24 rounded-none" />
            </div>
          </div>

          {/* Row 2: Milestone title & Description */}
          <div className="space-y-2">
            <Skeleton className="h-5 w-1/2 rounded-none" />
            <Skeleton className="h-4 w-5/6 rounded-none" />
          </div>

          {/* Row 3: Clean Metadata Footer & Details button */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Skeleton className="h-3.5 w-40 rounded-none" />
              <Skeleton className="h-3.5 w-28 rounded-none" />
              <Skeleton className="h-3.5 w-24 rounded-none" />
            </div>
            <Skeleton className="h-8 w-20 rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResolutionCenterPageSkeleton() {
  return (
    <div className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-8 sm:px-8 lg:px-10">
        {/* Page Header Skeleton */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#090a0c]/12 pb-5 dark:border-white/10 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-44 rounded-none" />
            <Skeleton className="h-8 w-64 rounded-none sm:h-9" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-none" />
            <Skeleton className="size-8 rounded-none" />
          </div>
        </div>

        {/* Filter & Search Bar Skeleton */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {DISPUTE_TAB_WIDTHS.map((widthClass, idx) => (
              <Skeleton
                key={idx}
                className={`h-8 ${widthClass} shrink-0 rounded-none`}
              />
            ))}
          </div>
          <Skeleton className="h-9 w-full shrink-0 rounded-none lg:w-72" />
        </div>

        <DisputeCardSkeletonList count={4} />
      </div>
    </div>
  );
}
