import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function ContractDetailSkeleton() {
  return (
    <div className="min-h-full bg-background font-sans">
      <div className="px-6 py-8 lg:px-8 max-w-7xl mx-auto space-y-6">
        {/* Top Breadcrumb Bar */}
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>

        {/* Main 12-Col Grid matching ContractDetail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (8 cols): Formal Contract Paper Document */}
          <div className="lg:col-span-8">
            <div className="rounded-xl border border-border bg-card p-6 sm:p-10 space-y-8 shadow-xs">
              {/* Paper Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
                <div className="space-y-2">
                  <Skeleton className="h-7 w-24" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Skeleton className="h-6 w-28 rounded-full" />
                  <Skeleton className="h-3.5 w-32" />
                </div>
              </div>

              {/* Contract Title & Scope */}
              <div className="space-y-3">
                <Skeleton className="h-7 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-3/4" />
              </div>

              {/* Parties Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-2.5"
                  >
                    <Skeleton className="h-3.5 w-16" />
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3.5 w-44" />
                  </div>
                ))}
              </div>

              {/* Financial Summary */}
              <div className="rounded-xl border border-border/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-24" />
                </div>
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3.5 w-20" />
                </div>
              </div>

              {/* Milestones Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-8 w-28 rounded-lg" />
                </div>
                <div className="divide-y divide-border rounded-xl border border-border">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="space-y-1.5 flex-1 min-w-[180px]">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-4 w-20" />
                        <Skeleton className="h-6 w-20 rounded-full" />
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
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <div className="space-y-2.5 pt-1">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
              <div className="border-t border-border/60 pt-3 flex items-start gap-2.5">
                <Skeleton className="size-4 shrink-0 mt-0.5" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            </div>

            {/* Shared Files Sidebar Card */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
              <div className="space-y-2.5">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/60 p-3"
                  >
                    <div className="flex items-center gap-2.5 flex-1">
                      <Skeleton className="size-8 rounded-lg shrink-0" />
                      <div className="space-y-1 flex-1">
                        <Skeleton className="h-3.5 w-32" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                    </div>
                    <Skeleton className="size-7 rounded-md shrink-0" />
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
