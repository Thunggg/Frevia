import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

const DISPUTE_TAB_WIDTHS = ["w-20", "w-28", "w-24", "w-24", "w-20", "w-20"] as const;

export function DisputeCardSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-xl border border-border bg-card p-5 space-y-3.5"
        >
          {/* Row 1: Case badges & Escrow amount */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-5 w-24 rounded-md" />
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="flex flex-col items-end gap-1">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>

          {/* Row 2: Milestone title & Description */}
          <div className="space-y-2">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-5/6" />
          </div>

          {/* Row 3: Clean Metadata Footer & Details button */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResolutionCenterPageSkeleton() {
  return (
    <div className="min-h-full bg-background font-sans">
      <div className="px-6 py-8 lg:px-8 max-w-7xl mx-auto space-y-5">
        {/* Page Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-8 w-64 sm:h-9" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-20 rounded-md" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
        </div>

        {/* Filter & Search Bar Skeleton */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {DISPUTE_TAB_WIDTHS.map((widthClass, idx) => (
              <Skeleton
                key={idx}
                className={`h-8 ${widthClass} rounded-lg shrink-0`}
              />
            ))}
          </div>
          <Skeleton className="h-9 w-full lg:w-72 rounded-lg shrink-0" />
        </div>

        <DisputeCardSkeletonList count={4} />
      </div>
    </div>
  );
}
