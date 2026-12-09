import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

const CONTRACT_TAB_WIDTHS = [
  "w-24",
  "w-20",
  "w-20",
  "w-24",
  "w-20",
  "w-20",
] as const;

export function ContractListSkeleton({ showSubtitle = false }: { showSubtitle?: boolean }) {
  return (
    <div className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <Skeleton className="h-8 w-44 rounded-none sm:h-9" />
          {showSubtitle ? <Skeleton className="mt-2 h-3.5 w-64 max-w-full rounded-none" /> : null}
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <div className="space-y-5">
          {/* Control Bar: Tabs & Search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {CONTRACT_TAB_WIDTHS.map((widthClass, idx) => (
                <Skeleton
                  key={idx}
                  className={`h-8 ${widthClass} shrink-0 rounded-none`}
                />
              ))}
            </div>
            <Skeleton className="h-9 w-full rounded-none sm:w-64" />
          </div>

          {/* Contract Cards Grid matching ContractCard */}
          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-none border border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#121416]"
              >
                <div className="flex h-[190px] items-center justify-center bg-[#f4f5f7] p-4 dark:bg-[#1a1d21]">
                  <div className="h-full w-[68%] max-w-[190px] space-y-2.5 border border-[#090a0c]/10 bg-[#ffffff] px-3 py-3 dark:border-white/10 dark:bg-[#121416]">
                    <div className="flex items-center justify-between border-b border-[#090a0c]/10 pb-1.5 dark:border-white/10">
                      <Skeleton className="h-2.5 w-10 rounded-none" />
                      <Skeleton className="h-2 w-12 rounded-none" />
                    </div>
                    <Skeleton className="h-2.5 w-4/5 rounded-none" />
                    <Skeleton className="h-2 w-full rounded-none" />
                    <Skeleton className="h-2 w-3/4 rounded-none" />
                    <div className="space-y-1.5 pt-2">
                      <Skeleton className="h-2 w-full rounded-none" />
                      <Skeleton className="h-2 w-5/6 rounded-none" />
                      <Skeleton className="h-2 w-2/3 rounded-none" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 p-3">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-4 shrink-0 rounded-none" />
                    <Skeleton className="h-4 flex-1 rounded-none" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3 w-20 rounded-none" />
                    <Skeleton className="h-3.5 w-16 rounded-none" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination skeleton */}
          <div className="mt-8 flex flex-col justify-between gap-4 border-t border-[#090a0c]/12 pt-6 sm:flex-row sm:items-center dark:border-white/10">
            <Skeleton className="h-4 w-36 rounded-none" />
            <div className="flex items-center gap-1 self-center sm:self-auto">
              <Skeleton className="h-8 w-20 rounded-none" />
              <Skeleton className="size-8 rounded-none" />
              <Skeleton className="size-8 rounded-none" />
              <Skeleton className="h-8 w-16 rounded-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
