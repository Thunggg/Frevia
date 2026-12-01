import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

type JobDetailSkeletonProps = {
  embedded?: boolean;
};

const SPEC_ROWS_COUNT = 6;
const SKILL_PILL_WIDTHS = ["w-16", "w-20", "w-24", "w-16", "w-20"] as const;

export function JobDetailSkeleton({ embedded = true }: JobDetailSkeletonProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background font-sans">
      {!embedded ? (
        <div className="h-[61px] border-b border-border bg-background/90">
          <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-6">
              <Skeleton className="h-7 w-24" />
              <div className="hidden md:flex items-center gap-3">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-5 w-14" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-9 w-24 rounded-none" />
            </div>
          </div>
        </div>
      ) : null}

      <main className="flex-1 pb-24 lg:pb-16">
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          {/* Top Breadcrumb & Back Link */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
            <Skeleton className="h-4 w-56 max-w-full" />
            <Skeleton className="h-4 w-28" />
          </div>

          {/* 2-Column Layout matching JobDetailContent */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            {/* Left Column */}
            <div className="min-w-0 space-y-8">
              <div className="space-y-3">
                <Skeleton className="h-6 w-32 rounded-full" />
                <Skeleton className="h-9 w-3/4" />
                <div className="flex items-center gap-4 pt-1">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>

              <div className="border-t border-border/60 pt-6 space-y-3">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-2/3" />
              </div>

              <div className="border-t border-border/60 pt-6 space-y-3">
                <Skeleton className="h-6 w-40" />
                <div className="flex flex-wrap gap-2">
                  {SKILL_PILL_WIDTHS.map((widthClass, idx) => (
                    <Skeleton
                      key={idx}
                      className={`h-7 ${widthClass} rounded-full`}
                    />
                  ))}
                </div>
              </div>

              <div className="border-t border-border/60 pt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-36" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="divide-y divide-border rounded-xl border border-border bg-card">
                  {Array.from({ length: 2 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3.5"
                    >
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sidebar */}
            <aside className="space-y-5">
              {/* Budget, Primary Actions & Specs Card */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-8 w-40" />
                </div>

                <div className="hidden lg:flex flex-col gap-2.5">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>

                <div className="divide-y divide-border/60 border-t border-border/60 pt-1">
                  {Array.from({ length: SPEC_ROWS_COUNT }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <Skeleton className="h-3.5 w-24" />
                      <Skeleton className="h-3.5 w-20" />
                    </div>
                  ))}
                </div>
              </div>

              {/* About the Client Card */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-28" />
                </div>

                <div className="flex items-center gap-3">
                  <Skeleton className="size-11 shrink-0 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Skeleton className="h-9 w-full rounded-xl" />
                  <Skeleton className="h-9 w-full rounded-xl" />
                </div>
              </div>

              {/* Escrow Protection Card */}
              <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 flex items-start gap-3">
                <Skeleton className="size-4 shrink-0 rounded-sm mt-0.5" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-44" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* Mobile Floating Action Bar Skeleton */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 lg:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="space-y-1">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-9 rounded-md" />
            <Skeleton className="h-9 w-24 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
