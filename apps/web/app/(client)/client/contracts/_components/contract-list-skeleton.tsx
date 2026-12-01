import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

const CONTRACT_TAB_WIDTHS = ["w-16", "w-20", "w-28", "w-24", "w-20"] as const;

export function ContractListSkeleton({ showSubtitle = false }: { showSubtitle?: boolean }) {
  return (
    <div className="min-h-full bg-background font-sans">
      <section className="border-b border-border bg-background">
        <div className="px-6 pt-8 pb-6 lg:px-8 max-w-7xl mx-auto">
          <Skeleton className="h-8 w-44 sm:h-9" />
          {showSubtitle ? <Skeleton className="mt-2 h-3.5 w-64 max-w-full" /> : null}
        </div>
      </section>

      <div className="px-6 py-8 lg:px-8 max-w-7xl mx-auto">
        <div className="space-y-5">
          {/* Control Bar: Tabs & Search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {CONTRACT_TAB_WIDTHS.map((widthClass, idx) => (
                <Skeleton
                  key={idx}
                  className={`h-8 ${widthClass} rounded-full shrink-0`}
                />
              ))}
            </div>
            <Skeleton className="h-8 w-full sm:w-64 rounded-full" />
          </div>

          {/* Contract Cards Grid matching ContractCard */}
          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-md border border-border/70 bg-card shadow-xs"
              >
                <div className="flex h-[190px] items-center justify-center bg-muted/40 p-4">
                  <div className="h-full w-[68%] max-w-[190px] bg-background/90 px-3 py-3 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-border/60 pb-1.5">
                      <Skeleton className="h-2.5 w-10" />
                      <Skeleton className="h-2 w-12" />
                    </div>
                    <Skeleton className="h-2.5 w-4/5" />
                    <Skeleton className="h-2 w-full" />
                    <Skeleton className="h-2 w-3/4" />
                    <div className="pt-2 space-y-1.5">
                      <Skeleton className="h-2 w-full" />
                      <Skeleton className="h-2 w-5/6" />
                      <Skeleton className="h-2 w-2/3" />
                    </div>
                  </div>
                </div>

                <div className="p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-4 shrink-0 rounded-sm" />
                    <Skeleton className="h-4 flex-1" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3.5 w-16 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
