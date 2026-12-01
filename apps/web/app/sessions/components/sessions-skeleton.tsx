import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function SessionsTableSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
    >
      <div className="grid grid-cols-[minmax(180px,1.8fr)_minmax(110px,1fr)_96px_minmax(130px,1fr)_minmax(130px,1fr)_96px] items-center gap-4 border-b border-border bg-muted/40 px-4 py-3.5">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="ml-auto h-4 w-16" />
      </div>

      <div className="divide-y divide-border/70">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="grid grid-cols-[minmax(180px,1.8fr)_minmax(110px,1fr)_96px_minmax(130px,1fr)_minmax(130px,1fr)_96px] items-center gap-4 px-4 py-4"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 shrink-0 rounded-xl" />
              <div className="min-w-0 space-y-1.5">
                <Skeleton className="h-4 w-40 max-w-full" />
                {index === 0 ? (
                  <Skeleton className="h-4 w-16 rounded-full" />
                ) : null}
              </div>
            </div>
            <Skeleton className="h-5 w-24 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-28" />
            <div className="ml-auto flex items-center justify-end gap-1">
              <Skeleton className="size-8 rounded-xl" />
              <Skeleton className="size-8 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SessionsPageSkeleton() {
  return (
    <div className="min-h-dvh bg-background font-sans" role="status" aria-busy="true">
      <div className="h-16 border-b border-border bg-background" />

      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Skeleton className="h-4 w-32" />
          <div className="mt-4 flex items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-44 sm:h-9" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-6 flex max-w-md gap-2">
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-full" />
        </div>
        <SessionsTableSkeleton />
      </div>
    </div>
  );
}
