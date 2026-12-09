import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function ForumLoading() {
  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] text-[var(--lp-fg)]">
      {/* Top Bar & Filter Tabs */}
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-8 lg:px-[var(--lp-gutter)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Skeleton className="h-9 w-36 rounded-none bg-[var(--lp-fg)]/10 sm:h-10" />
            <Skeleton className="h-10 w-44 rounded-none bg-[#0069D3]/20" />
          </div>

          <div className="mt-6 flex items-center gap-2 overflow-x-auto border-t border-[var(--lp-ring)] pt-2 pb-1">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-8 w-24 shrink-0 rounded-none bg-[var(--lp-fg)]/10"
              />
            ))}
          </div>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Discussions Feed */}
          <div className="lg:col-span-8">
            <div className="divide-y divide-[var(--lp-ring)] border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 px-5 py-5 sm:px-6"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                    <Skeleton className="size-10 shrink-0 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-fg)]/10" />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <Skeleton className="size-1.5 shrink-0 rounded-none bg-[var(--lp-accent)]/40" />
                        <Skeleton className="h-5 w-3/4 rounded-none bg-[var(--lp-fg)]/10" />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <Skeleton className="h-3.5 w-20 rounded-none bg-[var(--lp-fg)]/10" />
                        <Skeleton className="h-3.5 w-24 rounded-none bg-[var(--lp-fg)]/10" />
                        <Skeleton className="h-3.5 w-16 rounded-none bg-[var(--lp-fg)]/10" />
                        <Skeleton className="h-6 w-28 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)]" />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 -space-x-2 pl-2">
                    <Skeleton className="size-6 rounded-none bg-[var(--lp-fg)]/10 ring-2 ring-[var(--lp-bg)] sm:size-7" />
                    <Skeleton className="size-6 rounded-none bg-[var(--lp-fg)]/10 ring-2 ring-[var(--lp-bg)] sm:size-7" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Categories & Top Contributors */}
          <aside className="space-y-8 lg:col-span-4">
            <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--lp-ring)] pb-3">
                <Skeleton className="h-4 w-24 rounded-none bg-[var(--lp-fg)]/10" />
                <Skeleton className="h-4 w-6 rounded-none bg-[var(--lp-fg)]/10" />
              </div>
              <div className="mt-3 divide-y divide-[var(--lp-ring)]">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-3"
                  >
                    <Skeleton className="h-4 w-36 rounded-none bg-[var(--lp-fg)]/10" />
                    <Skeleton className="size-4 rounded-none bg-[var(--lp-fg)]/10" />
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-5 sm:p-6">
              <div className="space-y-2 border-b border-[var(--lp-ring)] pb-3">
                <Skeleton className="h-4 w-36 rounded-none bg-[var(--lp-fg)]/10" />
                <Skeleton className="h-3 w-56 max-w-full rounded-none bg-[var(--lp-fg)]/10" />
              </div>
              <div className="mt-4 space-y-3.5">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Skeleton className="h-4 w-5 shrink-0 rounded-none bg-[var(--lp-fg)]/10" />
                    <Skeleton className="size-8 shrink-0 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-fg)]/10" />
                    <Skeleton className="h-4 flex-1 rounded-none bg-[var(--lp-fg)]/10" />
                    <Skeleton className="h-4 w-8 shrink-0 rounded-none bg-[var(--lp-fg)]/10" />
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
