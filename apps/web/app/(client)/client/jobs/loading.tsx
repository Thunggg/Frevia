import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { JobCardSkeletonList } from "./_components/job-list-skeleton";

const TAB_WIDTHS = ["w-12", "w-20", "w-24", "w-20", "w-16", "w-16", "w-16"] as const;

export default function ClientJobsLoading() {
  return (
    <div className="min-h-full bg-background font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {/* Top Header Bar */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56 sm:h-9" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-lg" />
          </div>
        </div>

        {/* 3 Overview Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-border bg-card p-5 space-y-2.5">
              <Skeleton className="h-3.5 w-24" />
              <div className="flex items-baseline gap-2">
                <Skeleton className="h-8 w-10" />
                <Skeleton className="h-3.5 w-14" />
              </div>
            </div>
          ))}
        </div>

        {/* Tabs & Search Filter Row */}
        <div className="mt-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {TAB_WIDTHS.map((widthClass, idx) => (
              <Skeleton
                key={idx}
                className={`h-7 ${widthClass} rounded-lg shrink-0`}
              />
            ))}
          </div>
          <Skeleton className="h-8 w-full md:w-[240px] rounded-lg" />
        </div>

        {/* Job Cards List */}
        <div className="mt-5 space-y-3">
          <JobCardSkeletonList count={4} />
        </div>
      </div>
    </div>
  );
}
