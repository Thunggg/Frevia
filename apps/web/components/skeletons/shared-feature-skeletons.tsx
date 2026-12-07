import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

/**
 * Skeleton list matching `NotificationsClient` feed rows.
 */
export function NotificationSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div
      className="divide-y divide-[#090a0c]/12 overflow-hidden rounded-none border border-[#090a0c]/12 bg-[#ffffff] dark:divide-white/10 dark:border-white/10 dark:bg-[#121416]"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex items-start gap-4 px-5 py-4 sm:px-6 sm:py-5"
        >
          <Skeleton className="size-10 shrink-0 rounded-none" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-48 rounded-none" />
              <Skeleton className="h-4 w-10 rounded-none" />
            </div>
            <Skeleton className="h-3.5 w-full max-w-lg rounded-none" />
            <Skeleton className="h-3 w-28 rounded-none" />
          </div>
          <Skeleton className="size-8 shrink-0 rounded-none" />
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
    <div className="flex-1 bg-[#ffffff] font-sans dark:bg-[#090a0c]" aria-busy="true">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-8 w-44 rounded-none sm:h-9" />
                <Skeleton className="h-5 w-16 rounded-none" />
              </div>
              <Skeleton className="h-4 w-72 max-w-full rounded-none" />
            </div>
            <Skeleton className="h-9 w-36 shrink-0 rounded-none" />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
          <div className="inline-flex items-center gap-1.5">
            <Skeleton className="h-8 w-16 rounded-none" />
            <Skeleton className="h-8 w-20 rounded-none" />
            <Skeleton className="h-8 w-16 rounded-none" />
          </div>
          <Skeleton className="h-9 w-28 rounded-none" />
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
      <Skeleton className="size-14 rounded-none" />
      <div className="space-y-2">
        <Skeleton className="mx-auto h-6 w-48 rounded-none" />
        <Skeleton className="mx-auto h-4 w-64 rounded-none" />
      </div>
    </div>
  );
}

/**
 * Full-page skeleton matching `MilestonesPageContent`.
 */
export function MilestonesListPageSkeleton() {
  return (
    <div
      className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-8 pb-16 sm:px-8 lg:px-10">
        {/* Breadcrumb & Add Milestone button */}
        <div className="flex items-center justify-between gap-4 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-20 rounded-none" />
            <Skeleton className="h-3.5 w-24 rounded-none" />
            <Skeleton className="h-3.5 w-20 rounded-none" />
          </div>
          <Skeleton className="h-8 w-32 rounded-none" />
        </div>

        {/* Filter tabs + search */}
        <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
          <div className="flex h-9 items-center gap-1 border border-[#090a0c]/12 bg-[#f4f5f7] p-1 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-7 w-14 rounded-none" />
            <Skeleton className="h-7 w-20 rounded-none" />
            <Skeleton className="h-7 w-20 rounded-none" />
            <Skeleton className="h-7 w-22 rounded-none" />
          </div>
          <Skeleton className="h-9 w-full shrink-0 rounded-none sm:w-64" />
        </div>

        {/* Milestones list */}
        <div className="divide-y divide-[#090a0c]/10 border border-[#090a0c]/12 bg-[#ffffff] px-5 dark:divide-white/10 dark:border-white/10 dark:bg-[#121416]">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-12 rounded-none" />
                  <Skeleton className="h-5 w-20 rounded-none" />
                </div>
                <Skeleton className="h-5 w-2/3 rounded-none" />
                <div className="flex flex-wrap items-center gap-3">
                  <Skeleton className="h-3.5 w-24 rounded-none" />
                  <Skeleton className="h-3.5 w-28 rounded-none" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Skeleton className="h-8 w-24 rounded-none" />
                <Skeleton className="h-8 w-20 rounded-none" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Full-page skeleton matching `MilestoneDetailContent`.
 */
export function MilestoneDetailPageSkeleton() {
  return (
    <div
      className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-8 pb-16 sm:px-8 lg:px-10">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
          <Skeleton className="h-3.5 w-20 rounded-none" />
          <Skeleton className="h-3.5 w-24 rounded-none" />
          <Skeleton className="h-3.5 w-20 rounded-none" />
          <Skeleton className="h-3.5 w-28 rounded-none" />
        </div>

        {/* Title & Status header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#090a0c]/12 pb-4 dark:border-white/10 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-none" />
              <Skeleton className="h-4 w-24 rounded-none" />
            </div>
            <Skeleton className="h-7 w-72 max-w-full rounded-none" />
            <Skeleton className="h-4 w-48 rounded-none" />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-none" />
            <Skeleton className="h-9 w-28 rounded-none" />
          </div>
        </div>

        {/* Tabs row */}
        <div className="flex items-center gap-2 border-b border-[#090a0c]/12 pb-2 dark:border-white/10">
          <Skeleton className="h-8 w-24 rounded-none" />
          <Skeleton className="h-8 w-28 rounded-none" />
          <Skeleton className="h-8 w-20 rounded-none" />
        </div>

        {/* Overview cards */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
              <Skeleton className="h-5 w-32 rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-5/6 rounded-none" />
              <Skeleton className="h-4 w-2/3 rounded-none" />
            </div>
            <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
              <Skeleton className="h-5 w-36 rounded-none" />
              <Skeleton className="h-16 w-full rounded-none" />
            </div>
          </div>
          <div className="h-fit space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-5 w-28 rounded-none" />
            <Skeleton className="h-4 w-full rounded-none" />
            <Skeleton className="h-4 w-4/5 rounded-none" />
            <Skeleton className="h-4 w-3/4 rounded-none" />
          </div>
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
          className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 font-sans dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-none" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-36 rounded-none" />
                <Skeleton className="h-3 w-24 rounded-none" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-5 w-20 rounded-none" />
              <Skeleton className="h-5 w-16 rounded-none" />
            </div>
          </div>
          <Skeleton className="h-4 w-full rounded-none" />
          <Skeleton className="h-4 w-2/3 rounded-none" />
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
      className="flex min-h-full flex-col bg-[#ffffff] pb-[calc(5rem+env(safe-area-inset-bottom))] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-10">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-16 rounded-none" />
          <Skeleton className="h-3.5 w-36 rounded-none" />
          <Skeleton className="h-3.5 w-20 rounded-none" />
        </div>

        {/* Header */}
        <div className="mt-4 border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
          <Skeleton className="h-8 w-80 max-w-full rounded-none sm:h-9" />
          <div className="mt-2 flex items-center gap-2">
            <Skeleton className="h-3.5 w-28 rounded-none" />
            <Skeleton className="h-3.5 w-24 rounded-none" />
          </div>
        </div>

        {/* Filter Tabs + Search + Sort Bar */}
        <div className="mt-5 flex flex-col gap-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-1.5 dark:border-white/10 dark:bg-[#121416] md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-1 overflow-hidden">
            <Skeleton className="h-7 w-16 shrink-0 rounded-none" />
            <Skeleton className="h-7 w-20 shrink-0 rounded-none" />
            <Skeleton className="h-7 w-16 shrink-0 rounded-none" />
            <Skeleton className="h-7 w-18 shrink-0 rounded-none" />
            <Skeleton className="h-7 w-20 shrink-0 rounded-none" />
            <Skeleton className="h-7 w-16 shrink-0 rounded-none" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-44 rounded-none sm:w-52" />
            <Skeleton className="h-8 w-28 rounded-none" />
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
      className="flex flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <div className="mb-3 flex items-center gap-2">
            <Skeleton className="h-3.5 w-20 rounded-none" />
            <Skeleton className="h-3.5 w-24 rounded-none" />
          </div>
          <Skeleton className="h-8 w-44 rounded-none sm:h-9" />
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <div className="space-y-6 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416] sm:p-10">
          <div className="space-y-2 border-b border-[#090a0c]/10 pb-5 dark:border-white/10">
            <Skeleton className="h-7 w-52 rounded-none" />
            <Skeleton className="h-4 w-80 max-w-full rounded-none" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-none" />
            <Skeleton className="h-10 w-full rounded-none" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24 rounded-none" />
              <Skeleton className="h-10 w-full rounded-none" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-none" />
              <Skeleton className="h-10 w-full rounded-none" />
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-32 rounded-none" />
            <Skeleton className="h-40 w-full rounded-none" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Skeleton className="h-10 w-24 rounded-none" />
            <Skeleton className="h-10 w-32 rounded-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
