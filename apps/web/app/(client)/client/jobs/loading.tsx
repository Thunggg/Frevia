import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { JobCardSkeletonList } from "./_components/job-list-skeleton";

const TAB_WIDTHS = ["w-12", "w-20", "w-24", "w-20", "w-16", "w-16", "w-16"] as const;

export default function ClientJobsLoading() {
  return (
    <div className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      {/* Top Header Bar */}
      <header className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Skeleton className="h-8 w-56 rounded-none sm:h-9" />
              <Skeleton className="h-4 w-80 max-w-full rounded-none" />
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <Skeleton className="h-9 w-28 rounded-none" />
              <Skeleton className="h-9 w-36 rounded-none" />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-8 lg:px-10">
        {/* 3 Overview Stats Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="space-y-2.5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
              <Skeleton className="h-3.5 w-24 rounded-none" />
              <div className="flex items-baseline gap-2">
                <Skeleton className="h-8 w-10 rounded-none" />
                <Skeleton className="h-3.5 w-14 rounded-none" />
              </div>
            </div>
          ))}
        </div>

        {/* Tabs & Search Filter Row */}
        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-b border-[#090a0c]/12 pb-3 dark:border-white/10 md:flex-row md:items-center">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {TAB_WIDTHS.map((widthClass, idx) => (
              <Skeleton
                key={idx}
                className={`h-7 ${widthClass} shrink-0 rounded-none`}
              />
            ))}
          </div>
          <Skeleton className="h-8 w-full rounded-none md:w-[240px]" />
        </div>

        {/* Job Cards List */}
        <div className="mt-5 space-y-3">
          <JobCardSkeletonList count={4} />
        </div>
      </div>
    </div>
  );
}
