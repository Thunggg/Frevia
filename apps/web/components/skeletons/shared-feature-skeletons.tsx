import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

/**
 * Skeleton list matching `NotificationsClient` feed rows.
 */
export function NotificationSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div
      className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex items-start gap-4 px-5 py-4 sm:px-6 sm:py-5"
        >
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-48 rounded-md" />
              <Skeleton className="h-4 w-10 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-full max-w-lg rounded-md" />
            <Skeleton className="h-3 w-28 rounded-md" />
          </div>
          <Skeleton className="size-8 shrink-0 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

/**
 * Full-page skeleton matching `NotificationsClient`.
 */
export function NotificationsPageSkeleton() {
  return (
    <div className="flex-1 bg-background font-sans" aria-busy="true">
      <section className="border-b border-border bg-background">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-8 w-44 rounded-md sm:h-9" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-4 w-72 max-w-full rounded-md" />
            </div>
            <Skeleton className="h-9 w-36 shrink-0 rounded-full" />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-[#F1F0F5] p-1 dark:bg-zinc-900">
            <Skeleton className="h-8 w-16 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-16 rounded-full" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>

        <NotificationSkeletonList />
      </div>
    </div>
  );
}

/**
 * Skeleton matching `ConversationsEmptyView` center placeholder.
 */
export function ConversationsEmptySkeleton() {
  return (
    <div
      className="relative flex h-full flex-col items-center justify-center gap-4 px-6 text-center font-sans"
      aria-busy="true"
    >
      <Skeleton className="size-14 rounded-full" />
      <div className="space-y-2">
        <Skeleton className="mx-auto h-6 w-48 rounded-md" />
        <Skeleton className="mx-auto h-4 w-64 rounded-md" />
      </div>
    </div>
  );
}

/**
 * Full-page skeleton matching `MilestonesPageContent`.
 */
export function MilestonesListPageSkeleton() {
  return (
    <div className="mx-auto space-y-4 pb-16 font-sans" aria-busy="true">
      {/* Breadcrumb & Add Milestone button */}
      <div className="flex items-center justify-between gap-4 pb-1">
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-20 rounded-md" />
          <Skeleton className="h-3.5 w-24 rounded-md" />
          <Skeleton className="h-3.5 w-20 rounded-md" />
        </div>
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>

      {/* Filter tabs + search */}
      <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
        <div className="flex h-8 items-center gap-1 rounded-full bg-[#F1F0F5] p-1 dark:bg-muted">
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-22 rounded-full" />
        </div>
        <Skeleton className="h-8 w-full shrink-0 rounded-full sm:w-64" />
      </div>

      {/* Milestones borderless list */}
      <div className="divide-y divide-border/40">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-12 rounded-md" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-5 w-2/3 rounded-md" />
              <div className="flex flex-wrap items-center gap-3">
                <Skeleton className="h-3.5 w-24 rounded-md" />
                <Skeleton className="h-3.5 w-28 rounded-md" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Full-page skeleton matching `MilestoneDetailContent`.
 */
export function MilestoneDetailPageSkeleton() {
  return (
    <div className="mx-auto space-y-4 pb-16 font-sans" aria-busy="true">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-3.5 w-20 rounded-md" />
        <Skeleton className="h-3.5 w-24 rounded-md" />
        <Skeleton className="h-3.5 w-20 rounded-md" />
        <Skeleton className="h-3.5 w-28 rounded-md" />
      </div>

      {/* Title & Status header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border/60 pb-4 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
          <Skeleton className="h-7 w-72 max-w-full rounded-md" />
          <Skeleton className="h-4 w-48 rounded-md" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>

      {/* Tabs row */}
      <div className="flex items-center gap-2 border-b border-border/60 pb-2">
        <Skeleton className="h-8 w-24 rounded-lg" />
        <Skeleton className="h-8 w-28 rounded-lg" />
        <Skeleton className="h-8 w-20 rounded-lg" />
      </div>

      {/* Overview cards */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-5/6 rounded-md" />
            <Skeleton className="h-4 w-2/3 rounded-md" />
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-5 w-36 rounded-md" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-card p-5 h-fit">
          <Skeleton className="h-5 w-28 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-4/5 rounded-md" />
          <Skeleton className="h-4 w-3/4 rounded-md" />
        </div>
      </div>
    </div>
  );
}

/**
 * List skeleton matching `ProposalList` cards on Client Job Proposals page.
 */
export function ClientJobProposalCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-xl border border-border bg-card p-5 font-sans"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-36 rounded-md" />
                <Skeleton className="h-3 w-24 rounded-md" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-2/3 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/**
 * Full-page skeleton matching `ProposalList` page on Client Job Proposals route.
 */
export function ClientJobProposalsPageSkeleton() {
  return (
    <div
      className="flex min-h-full flex-col bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] font-sans"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-16 rounded-md" />
          <Skeleton className="h-3.5 w-36 rounded-md" />
          <Skeleton className="h-3.5 w-20 rounded-md" />
        </div>

        {/* Header */}
        <div className="mt-4 border-b border-border pb-5">
          <Skeleton className="h-8 w-80 max-w-full rounded-md sm:h-9" />
          <div className="mt-2 flex items-center gap-2">
            <Skeleton className="h-3.5 w-28 rounded-md" />
            <Skeleton className="h-3.5 w-24 rounded-md" />
          </div>
        </div>

        {/* Filter Tabs + Search + Sort Bar */}
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border bg-card p-1.5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-1 overflow-hidden">
            <Skeleton className="h-7 w-16 shrink-0 rounded-lg" />
            <Skeleton className="h-7 w-20 shrink-0 rounded-lg" />
            <Skeleton className="h-7 w-16 shrink-0 rounded-lg" />
            <Skeleton className="h-7 w-18 shrink-0 rounded-lg" />
            <Skeleton className="h-7 w-20 shrink-0 rounded-lg" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-44 rounded-lg sm:w-52" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
        </div>

        <div className="mt-5">
          <ClientJobProposalCardsSkeleton />
        </div>
      </div>
    </div>
  );
}

/**
 * Full-page skeleton matching `PostJobPageContent`.
 */
export function ClientPostJobPageSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col bg-background font-sans"
      aria-busy="true"
    >
      <section className="border-b border-border bg-card/40">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-20 rounded-md" />
            <Skeleton className="h-3.5 w-24 rounded-md" />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-10">
          <div className="space-y-2 border-b border-border/60 pb-5">
            <Skeleton className="h-7 w-52 rounded-md" />
            <Skeleton className="h-4 w-80 max-w-full rounded-md" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24 rounded-md" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Skeleton className="h-10 w-24 rounded-lg" />
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
