import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function ContractDetailSkeleton() {
  return (
    <div className="min-h-full bg-[#ffffff] dark:bg-[#090a0c] font-sans">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-8 lg:px-10">
        {/* Top Breadcrumb Bar */}
        <div className="flex items-center justify-between border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-20 rounded-none" />
            <Skeleton className="h-4 w-28 rounded-none" />
            <Skeleton className="h-4 w-24 rounded-none" />
          </div>
        </div>

        {/* Main 12-Col Grid matching ContractDetail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (8 cols): Formal Contract Paper Document */}
          <div className="lg:col-span-8">
            <div className="space-y-8 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 sm:p-10 dark:border-white/10 dark:bg-[#121416]">
              {/* Paper Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#090a0c]/12 pb-6 dark:border-white/10">
                <div className="space-y-2">
                  <Skeleton className="h-7 w-24 rounded-none" />
                  <Skeleton className="h-4 w-48 rounded-none" />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Skeleton className="h-6 w-28 rounded-none" />
                  <Skeleton className="h-3.5 w-32 rounded-none" />
                </div>
              </div>

              {/* Contract Title & Scope */}
              <div className="space-y-3">
                <Skeleton className="h-7 w-2/3 rounded-none" />
                <Skeleton className="h-4 w-full rounded-none" />
                <Skeleton className="h-4 w-5/6 rounded-none" />
                <Skeleton className="h-4 w-3/4 rounded-none" />
              </div>

              {/* Parties Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="space-y-2.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/60 p-4 dark:border-white/10 dark:bg-[#1a1d21]/60"
                  >
                    <Skeleton className="h-3.5 w-16 rounded-none" />
                    <Skeleton className="h-4 w-36 rounded-none" />
                    <Skeleton className="h-3.5 w-44 rounded-none" />
                  </div>
                ))}
              </div>

              {/* Financial Summary */}
              <div className="space-y-3 rounded-none border border-[#090a0c]/12 p-4 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-32 rounded-none" />
                  <Skeleton className="h-5 w-24 rounded-none" />
                </div>
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-28 rounded-none" />
                  <Skeleton className="h-3.5 w-20 rounded-none" />
                </div>
              </div>

              {/* Milestones Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-36 rounded-none" />
                  <Skeleton className="h-8 w-28 rounded-none" />
                </div>
                <div className="divide-y divide-[#090a0c]/12 rounded-none border border-[#090a0c]/12 dark:divide-white/10 dark:border-white/10">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="space-y-1.5 flex-1 min-w-[180px]">
                        <Skeleton className="h-4 w-48 rounded-none" />
                        <Skeleton className="h-3 w-32 rounded-none" />
                      </div>
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-4 w-20 rounded-none" />
                        <Skeleton className="h-6 w-20 rounded-none" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (4 cols): Actions Sidebar + Shared Files Sidebar */}
          <div className="lg:col-span-4 space-y-6">
            {/* Action Controls Card */}
            <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-32 rounded-none" />
                <Skeleton className="h-5 w-20 rounded-none" />
              </div>
              <div className="space-y-2.5 pt-1">
                <Skeleton className="h-10 w-full rounded-none" />
                <Skeleton className="h-10 w-full rounded-none" />
                <Skeleton className="h-10 w-full rounded-none" />
              </div>
              <div className="flex items-start gap-2.5 border-t border-[#090a0c]/12 pt-3 dark:border-white/10">
                <Skeleton className="mt-0.5 size-4 shrink-0 rounded-none" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-32 rounded-none" />
                  <Skeleton className="h-3 w-full rounded-none" />
                </div>
              </div>
            </div>

            {/* Shared Files Sidebar Card */}
            <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-28 rounded-none" />
                <Skeleton className="h-8 w-20 rounded-none" />
              </div>
              <div className="space-y-2.5">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-none border border-[#090a0c]/12 p-3 dark:border-white/10"
                  >
                    <div className="flex items-center gap-2.5 flex-1">
                      <Skeleton className="size-8 shrink-0 rounded-none" />
                      <div className="space-y-1 flex-1">
                        <Skeleton className="h-3.5 w-32 rounded-none" />
                        <Skeleton className="h-3 w-16 rounded-none" />
                      </div>
                    </div>
                    <Skeleton className="size-7 shrink-0 rounded-none" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
