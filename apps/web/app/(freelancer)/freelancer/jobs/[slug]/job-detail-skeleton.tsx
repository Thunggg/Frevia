import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

type JobDetailSkeletonProps = {
  embedded?: boolean;
};

const SPEC_ROWS_COUNT = 6;
const SKILL_PILL_WIDTHS = ["w-16", "w-20", "w-24", "w-16", "w-20"] as const;

export function JobDetailSkeleton({ embedded = true }: JobDetailSkeletonProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      {!embedded ? (
        <div className="h-[61px] border-b border-[#090a0c]/12 bg-[#ffffff]/95 dark:border-white/10 dark:bg-[#090a0c]/95">
          <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 sm:px-8 lg:px-10">
            <div className="flex items-center gap-6">
              <Skeleton className="h-7 w-24 rounded-none" />
              <div className="hidden items-center gap-3 md:flex">
                <Skeleton className="h-5 w-16 rounded-none" />
                <Skeleton className="h-5 w-14 rounded-none" />
                <Skeleton className="h-5 w-14 rounded-none" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-16 rounded-none" />
              <Skeleton className="h-9 w-24 rounded-none" />
            </div>
          </div>
        </div>
      ) : null}

      <main className="flex-1 pb-24 lg:pb-16">
        <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-10">
          {/* Top Breadcrumb & Back Link */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#090a0c]/12 pb-4 dark:border-white/10">
            <Skeleton className="h-4 w-56 max-w-full rounded-none" />
            <Skeleton className="h-4 w-28 rounded-none" />
          </div>

          {/* 2-Column Layout matching JobDetailContent */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            {/* Left Column */}
            <div className="min-w-0 space-y-8">
              <div className="space-y-3">
                <Skeleton className="h-6 w-32 rounded-none" />
                <Skeleton className="h-9 w-3/4 rounded-none" />
                <div className="flex items-center gap-4 pt-1">
                  <Skeleton className="h-4 w-24 rounded-none" />
                  <Skeleton className="h-4 w-24 rounded-none" />
                </div>
              </div>

              <div className="space-y-3 border-t border-[#090a0c]/12 pt-6 dark:border-white/10">
                <Skeleton className="h-6 w-28 rounded-none" />
                <Skeleton className="h-4 w-full rounded-none" />
                <Skeleton className="h-4 w-11/12 rounded-none" />
                <Skeleton className="h-4 w-4/5 rounded-none" />
                <Skeleton className="h-4 w-2/3 rounded-none" />
              </div>

              <div className="space-y-3 border-t border-[#090a0c]/12 pt-6 dark:border-white/10">
                <Skeleton className="h-6 w-40 rounded-none" />
                <div className="flex flex-wrap gap-2">
                  {SKILL_PILL_WIDTHS.map((widthClass, idx) => (
                    <Skeleton
                      key={idx}
                      className={`h-7 ${widthClass} rounded-none`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-[#090a0c]/12 pt-6 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-36 rounded-none" />
                  <Skeleton className="h-4 w-20 rounded-none" />
                </div>
                <div className="divide-y divide-[#090a0c]/12 rounded-none border border-[#090a0c]/12 bg-[#ffffff] dark:divide-white/10 dark:border-white/10 dark:bg-[#121416]">
                  {Array.from({ length: 2 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <Skeleton className="h-4 w-48 rounded-none" />
                      <Skeleton className="h-4 w-24 rounded-none" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sidebar */}
            <aside className="space-y-5">
              {/* Budget, Primary Actions & Specs Card */}
              <div className="space-y-5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-16 rounded-none" />
                    <Skeleton className="h-5 w-20 rounded-none" />
                  </div>
                  <Skeleton className="h-8 w-40 rounded-none" />
                </div>

                <div className="hidden flex-col gap-2.5 lg:flex">
                  <Skeleton className="h-10 w-full rounded-none" />
                  <Skeleton className="h-10 w-full rounded-none" />
                </div>

                <div className="divide-y divide-[#090a0c]/12 border-t border-[#090a0c]/12 pt-1 dark:divide-white/10 dark:border-white/10">
                  {Array.from({ length: SPEC_ROWS_COUNT }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <Skeleton className="h-3.5 w-24 rounded-none" />
                      <Skeleton className="h-3.5 w-20 rounded-none" />
                    </div>
                  ))}
                </div>
              </div>

              {/* About the Client Card */}
              <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-28 rounded-none" />
                  <Skeleton className="h-3 w-28 rounded-none" />
                </div>

                <div className="flex items-center gap-3">
                  <Skeleton className="size-11 shrink-0 rounded-none" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-32 rounded-none" />
                    <Skeleton className="h-3 w-24 rounded-none" />
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Skeleton className="h-9 w-full rounded-none" />
                  <Skeleton className="h-9 w-full rounded-none" />
                </div>
              </div>

              {/* Escrow Protection Card */}
              <div className="flex items-start gap-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#121416]">
                <Skeleton className="mt-0.5 size-4 shrink-0 rounded-none" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-44 rounded-none" />
                  <Skeleton className="h-3 w-full rounded-none" />
                  <Skeleton className="h-3 w-5/6 rounded-none" />
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* Mobile Floating Action Bar Skeleton */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#090a0c]/12 bg-[#ffffff]/95 p-3 dark:border-white/10 dark:bg-[#090a0c]/95 lg:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="space-y-1">
            <Skeleton className="h-3 w-14 rounded-none" />
            <Skeleton className="h-4 w-28 rounded-none" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-9 rounded-none" />
            <Skeleton className="h-9 w-24 rounded-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
