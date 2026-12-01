import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

/**
 * Skeleton matching admin CRUD list pages (title + subtitle + action, filter bar, data table).
 */
export function AdminListPageSkeleton() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col space-y-6 bg-background p-6 font-sans sm:p-8"
      aria-busy="true"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52 rounded-md" />
          <Skeleton className="h-4 w-72 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-32 shrink-0 rounded-md" />
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-10 flex-1 min-w-[200px] rounded-md" />
        <Skeleton className="h-10 w-36 rounded-md" />
        <Skeleton className="h-10 w-32 rounded-md" />
      </div>

      {/* Table card */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center gap-4 border-b border-border bg-muted/40 px-4 py-3">
          <Skeleton className="h-4 w-12 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
          <Skeleton className="h-4 w-28 rounded-md" />
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="ml-auto h-4 w-20 rounded-md" />
        </div>
        <div className="divide-y divide-border/60">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-3.5">
              <Skeleton className="h-4 w-10 rounded-md" />
              <Skeleton className="h-4 w-44 rounded-md" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-24 rounded-md" />
              <div className="ml-auto flex items-center gap-2">
                <Skeleton className="size-8 rounded-md" />
                <Skeleton className="size-8 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Skeleton matching admin entity detail / edit pages.
 */
export function AdminDetailPageSkeleton() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col space-y-6 bg-background p-6 font-sans sm:p-8"
      aria-busy="true"
    >
      <Skeleton className="h-4 w-32 rounded-md" />

      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64 max-w-full rounded-md" />
          <Skeleton className="h-4 w-48 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24 rounded-md" />
          <Skeleton className="h-9 w-24 rounded-md" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-border bg-card p-6 lg:col-span-2">
          <Skeleton className="h-5 w-36 rounded-md" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="space-y-1.5">
                <Skeleton className="h-3.5 w-24 rounded-md" />
                <Skeleton className="h-5 w-40 rounded-md" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4 rounded-xl border border-border bg-card p-6 h-fit">
          <Skeleton className="h-5 w-28 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-4/5 rounded-md" />
          <Skeleton className="h-9 w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}

/**
 * List skeleton matching `ExpertDisputes` borderless divide-y case rows.
 */
export function ExpertDisputesListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="divide-y divide-border/30 font-sans" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Skeleton className="mt-0.5 size-7 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-4 w-20 rounded-md" />
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-4 w-24 rounded-md" />
              </div>
              <Skeleton className="h-5 w-2/3 rounded-md" />
              <Skeleton className="h-3.5 w-48 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-8 w-24 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Full-page skeleton matching `ExpertDisputes`.
 */
export function ExpertDisputesPageSkeleton() {
  return (
    <div className="mx-auto space-y-4 pb-16 font-sans" aria-busy="true">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 pb-1">
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-14 rounded-md" />
          <Skeleton className="h-3.5 w-36 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-20 rounded-md" />
          <Skeleton className="size-7 rounded-lg" />
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
        <div className="flex h-8 items-center gap-1 rounded-full bg-muted p-1">
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <Skeleton className="h-8 w-full rounded-full sm:w-64" />
      </div>

      <ExpertDisputesListSkeleton />
    </div>
  );
}

/**
 * Skeleton matching `ExpertDisputeDetail` view inside `ExpertDisputes`.
 */
export function ExpertDisputeDetailSkeleton() {
  return (
    <div className="space-y-5 pb-16 font-sans" aria-busy="true">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      <div className="space-y-2 border-b border-border/60 pb-4">
        <Skeleton className="h-7 w-72 max-w-full rounded-md" />
        <Skeleton className="h-4 w-56 rounded-md" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-5/6 rounded-md" />
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-5 w-36 rounded-md" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-card p-5 h-fit">
          <Skeleton className="h-5 w-32 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-3/4 rounded-md" />
          <Skeleton className="h-9 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
