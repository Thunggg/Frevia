import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

const DEFAULT_LIST_COUNT = 4;
const DEFAULT_CATEGORY_COUNT = 6;

/**
 * Skeleton list matching `JobCard` in `apps/web/app/(freelancer)/_components/job-card.tsx`.
 */
export function JobCardListSkeleton({
  count = DEFAULT_LIST_COUNT,
}: {
  count?: number;
}) {
  return (
    <div className="space-y-4 font-sans" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]"
        >
          {/* Row 1: status badge + posted time + proposals count + bookmark button */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-5 w-16 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-20 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
            <Skeleton className="size-9 shrink-0 rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]" />
          </div>

          {/* Row 2: job title + apply button */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <Skeleton className="h-6 w-3/4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-8 w-24 shrink-0 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
          </div>

          {/* Row 3: budget & dates */}
          <div className="flex flex-wrap items-center gap-4">
            <Skeleton className="h-4 w-44 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-3.5 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>

          {/* Row 4: 2-line description summary */}
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-3.5 w-5/6 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>

          {/* Row 5: skills and category chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Skeleton className="h-7 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-7 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-7 w-14 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-7 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton list matching Saved Searches cards in `FindWorkContent`.
 */
export function SavedSearchesListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3 font-sans" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-48 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <div className="flex flex-wrap items-center gap-1.5">
              <Skeleton className="h-5 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <Skeleton className="h-5 w-28 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <Skeleton className="h-5 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-8 w-20 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
            <Skeleton className="size-8 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton grid matching `ClientDirectory` cards.
 */
export function ClientDirectoryGridSkeleton({
  count = DEFAULT_LIST_COUNT,
  label,
}: {
  count?: number;
  label?: string;
}) {
  return (
    <div
      className="grid gap-4 font-sans sm:grid-cols-2"
      aria-label={label}
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex flex-col justify-between rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
        >
          <div>
            <div className="flex items-start gap-3.5">
              <Skeleton className="size-12 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                <Skeleton className="h-4 w-3/4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <Skeleton className="h-3.5 w-1/2 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              </div>
            </div>
            <div className="mt-4 space-y-1.5">
              <Skeleton className="h-3.5 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-11/12 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-2/3 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
            <Skeleton className="h-3.5 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
        </div>
      ))}
    </div>
  );
}

function HomeProfileSidebarSkeleton() {
  return (
    <aside
      className="w-full shrink-0 space-y-4 font-sans lg:w-80"
      aria-hidden="true"
    >
      {/* Profile Summary Card */}
      <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex items-center gap-3.5">
          <Skeleton className="size-13 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-36 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-3 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
        </div>

        <div className="space-y-2 border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="size-3.5 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <Skeleton className="h-3.5 w-16 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>

        <div className="space-y-2 border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-32 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-3 w-8 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
        </div>
      </div>

      {/* Identity Verification Card */}
      <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-5 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex items-center gap-2">
          <Skeleton className="size-4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-4 w-36 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-3 w-4/5 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
        <Skeleton className="h-3.5 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
      </div>

      {/* Reach More Clients Card */}
      <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-36 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="size-4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
        <div className="divide-y divide-[#090a0c]/10 border-t border-[#090a0c]/10 pt-1 dark:divide-white/10 dark:border-white/10">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex items-center justify-between py-2.5">
              <Skeleton className="h-3.5 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-10 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="size-3.5 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

/**
 * Full-route skeleton matching `FindWorkContent` and `HomeProfileSidebar`.
 */
export function FindWorkPageSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-6 sm:px-8 lg:px-10">
        {/* Hero Banner */}
        <Skeleton className="h-36 w-full rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] sm:h-52 md:h-60 dark:border-white/10 dark:bg-[#121416]" />

        {/* Search Input + Submit Button matching FindWorkContent */}
        <div className="flex flex-col gap-2 border border-[#090a0c]/12 bg-[#ffffff] p-2.5 sm:flex-row sm:items-center sm:p-3 dark:border-white/10 dark:bg-[#121416]">
          <Skeleton className="h-10 flex-1 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          <Skeleton className="h-10 w-full shrink-0 rounded-none bg-[#0069d3]/25 sm:w-28" />
        </div>

        {/* 5 Tabs Row */}
        <div className="flex items-center gap-6 overflow-hidden border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
          <Skeleton className="h-4 w-24 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-4 w-24 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-4 w-28 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-4 w-22 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-4 w-24 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>

        {/* Two-Column Home Content */}
        <div className="flex flex-col items-start gap-8 pt-1 lg:flex-row">
          <div className="w-full min-w-0 flex-1 space-y-4">
            <div className="flex items-center justify-between border-b border-[#090a0c]/10 pb-3 dark:border-white/10">
              <Skeleton className="h-3.5 w-52 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-8 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
            <JobCardListSkeleton />
          </div>

          <HomeProfileSidebarSkeleton />
        </div>
      </div>
    </div>
  );
}

/**
 * Grid skeleton matching the All Categories 3-column list cards.
 */
export function CategoryGridSkeleton({
  count = DEFAULT_CATEGORY_COUNT,
}: {
  count?: number;
}) {
  return (
    <div
      className="grid gap-3.5 font-sans sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 sm:p-5 dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <Skeleton className="size-9 shrink-0 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-3/4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3 w-20 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
          </div>
          <Skeleton className="size-4 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
      ))}
    </div>
  );
}

function PopularCategoriesGridSkeleton({
  count = DEFAULT_CATEGORY_COUNT,
}: {
  count?: number;
}) {
  return (
    <div
      className="mt-5 grid gap-4 font-sans sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex h-full flex-col justify-between rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="size-10 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <Skeleton className="h-6 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            </div>
            <Skeleton className="mt-5 h-5 w-2/3 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <div className="mt-3 space-y-1.5">
              <Skeleton className="h-3.5 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-5/6 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3.5 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
      ))}
    </div>
  );
}

/**
 * Full-route skeleton matching `CategoryListContent`.
 */
export function CategoryListPageSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col bg-[#ffffff] pb-20 font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      {/* Header Band */}
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <Skeleton className="h-6 w-32 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          <Skeleton className="mt-3 h-9 w-72 max-w-full rounded-none bg-[#090a0c]/8 sm:w-96 dark:bg-white/8" />
          <Skeleton className="mt-3 h-4 w-80 max-w-full rounded-none bg-[#090a0c]/8 sm:w-[28rem] dark:bg-white/8" />
          <div className="mt-6 max-w-2xl border border-[#090a0c]/12 bg-[#ffffff] p-2 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-10 w-full rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-8 sm:px-8 lg:px-10">
        {/* Popular Categories */}
        <section>
          <div className="flex flex-col justify-between gap-2 border-b border-[#090a0c]/12 pb-4 sm:flex-row sm:items-end dark:border-white/10">
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-44 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-64 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
            <Skeleton className="h-3.5 w-20 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <PopularCategoriesGridSkeleton />
        </section>

        {/* All Categories */}
        <section className="mt-12">
          <div className="flex flex-col justify-between gap-2 border-b border-[#090a0c]/12 pb-4 sm:flex-row sm:items-end dark:border-white/10">
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-40 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-3.5 w-72 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
            <Skeleton className="h-3.5 w-20 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <div className="mt-5">
            <CategoryGridSkeleton />
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * Full-route skeleton matching `CategoryDetailContent`.
 */
export function CategoryDetailPageSkeleton() {
  return (
    <div
      className="flex flex-1 flex-col bg-[#ffffff] pb-[calc(5rem+env(safe-area-inset-bottom))] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-10">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-3.5 w-32 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>

        {/* Category Info Card */}
        <section className="mt-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 sm:p-8 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-3xl flex-1 space-y-2.5">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="h-3.5 w-16 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              </div>
              <Skeleton className="h-8 w-64 max-w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-full max-w-xl rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
            <Skeleton className="h-9 w-36 shrink-0 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>

          <div className="mt-6 flex flex-col gap-2 border-t border-[#090a0c]/10 pt-5 sm:flex-row sm:items-center dark:border-white/10">
            <Skeleton className="h-10 flex-1 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-10 w-28 shrink-0 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
          </div>
        </section>

        {/* Jobs Section */}
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
            <Skeleton className="h-6 w-40 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-3.5 w-16 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <JobCardListSkeleton />
        </section>
      </div>
    </div>
  );
}

/**
 * List skeleton matching `MyProposalsContent` proposal article cards.
 */
export function ProposalsListSkeleton({
  count = DEFAULT_LIST_COUNT,
}: {
  count?: number;
}) {
  return (
    <div className="space-y-3 font-sans" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="size-1.5 rounded-none" />
                <Skeleton className="h-3.5 w-20 rounded-none" />
                <Skeleton className="h-3.5 w-24 rounded-none" />
                <Skeleton className="h-3.5 w-28 rounded-none" />
              </div>
              <Skeleton className="mt-2.5 h-6 w-3/4 rounded-none" />
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                <Skeleton className="h-3.5 w-24 rounded-none" />
                <Skeleton className="h-3.5 w-28 rounded-none" />
              </div>
            </div>
            <Skeleton className="h-8 w-20 shrink-0 rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Full-route skeleton matching `MyProposalsContent`.
 */
export function MyProposalsPageSkeleton() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-8 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-8 lg:px-10">
        {/* Page Header */}
        <div className="border-b border-[#090a0c]/12 pb-6 dark:border-white/10">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-8 w-44 rounded-none sm:h-9 sm:w-52" />
              <Skeleton className="h-4 w-72 max-w-full rounded-none" />
            </div>
            <Skeleton className="h-4 w-24 rounded-none" />
          </div>
        </div>

        {/* Status Filter Tabs Bar */}
        <div className="mt-6 flex items-center gap-1.5 overflow-hidden border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
          <Skeleton className="h-8 w-16 shrink-0 rounded-none" />
          <Skeleton className="h-8 w-20 shrink-0 rounded-none" />
          <Skeleton className="h-8 w-24 shrink-0 rounded-none" />
          <Skeleton className="h-8 w-18 shrink-0 rounded-none" />
          <Skeleton className="h-8 w-20 shrink-0 rounded-none" />
          <Skeleton className="h-8 w-24 shrink-0 rounded-none" />
          <Skeleton className="h-8 w-20 shrink-0 rounded-none" />
        </div>

        {/* Proposals List */}
        <div className="mt-6">
          <ProposalsListSkeleton />
        </div>
      </div>
    </div>
  );
}

/**
 * Full-route skeleton matching `ProposalDetailContent`.
 */
export function ProposalDetailPageSkeleton() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      {/* Header summary band */}
      <section className="border-b border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#121416]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <Skeleton className="h-4 w-32 rounded-none" />
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-24 rounded-none" />
              <Skeleton className="h-8 w-3/4 max-w-xl rounded-none" />
              <Skeleton className="h-3.5 w-44 rounded-none" />
            </div>
            <Skeleton className="h-4 w-24 shrink-0 rounded-none" />
          </div>
        </div>
      </section>

      {/* Main form & summary sidebar */}
      <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-10">
        <section className="space-y-5 border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
          <Skeleton className="h-6 w-40 rounded-none" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-none" />
            <Skeleton className="h-52 w-full rounded-none" />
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
        </section>

        <aside className="h-fit space-y-4 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-5 dark:border-white/10 dark:bg-[#121416]">
          <Skeleton className="h-5 w-32 rounded-none" />
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-20 rounded-none" />
              <Skeleton className="h-4 w-24 rounded-none" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-none" />
              <Skeleton className="h-4 w-20 rounded-none" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-none" />
              <Skeleton className="h-4 w-28 rounded-none" />
            </div>
          </div>
          <Skeleton className="mt-2 h-10 w-full rounded-none" />
        </aside>
      </div>
    </div>
  );
}

/**
 * Full-route skeleton matching `SearchJobsContent`.
 */
export function SearchJobsPageSkeleton() {
  return (
    <div
      className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-8 lg:px-10">
        {/* Breadcrumb + Search bar */}
        <div className="space-y-4">
          <Skeleton className="h-3.5 w-44 rounded-none" />
          <Skeleton className="h-12 w-full rounded-none" />
        </div>

        {/* Toolbar (Save Search + Sort) */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#090a0c]/12 pt-1 pb-4 dark:border-white/10 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-9 w-28 rounded-none" />
            <Skeleton className="h-9 w-32 rounded-none" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-none" />
            <Skeleton className="h-9 w-36 rounded-none" />
          </div>
        </div>

        {/* Filters sidebar / column + Job Cards */}
        <div className="flex flex-col gap-6 lg:flex-row">
          <aside className="hidden w-72 shrink-0 space-y-5 border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] lg:block">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="space-y-2 border-b border-[#090a0c]/12 pb-4 dark:border-white/10"
              >
                <Skeleton className="h-4 w-28 rounded-none" />
                <Skeleton className="h-3.5 w-36 rounded-none" />
                <Skeleton className="h-3.5 w-32 rounded-none" />
              </div>
            ))}
          </aside>
          <div className="min-w-0 flex-1">
            <JobCardListSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full-route skeleton matching `FindWorkGuestView` on `/job`.
 */
export function GuestFindWorkPageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]" aria-busy="true">
      {/* Guest Header Bar */}
      <div className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-8 lg:px-10">
          <div className="flex items-center gap-6">
            <Skeleton className="h-8 w-24 rounded-none" />
            <div className="hidden items-center gap-3 md:flex">
              <Skeleton className="h-6 w-20 rounded-none" />
              <Skeleton className="h-6 w-16 rounded-none" />
              <Skeleton className="h-6 w-16 rounded-none" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-none" />
            <Skeleton className="h-9 w-24 rounded-none" />
          </div>
        </div>
      </div>

      <main className="flex-1 pt-6 pb-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          {/* Toolbar */}
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3 sm:flex-nowrap">
              <Skeleton className="h-10 min-w-[220px] max-w-md flex-1 rounded-none" />
              <Skeleton className="h-10 w-28 shrink-0 rounded-none" />
              <Skeleton className="h-4 w-24 rounded-none" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Skeleton className="h-10 w-32 rounded-none" />
              <Skeleton className="h-10 w-28 rounded-none" />
              <Skeleton className="h-10 w-28 rounded-none" />
            </div>
          </div>

          <JobCardListSkeleton />
        </div>
      </main>
    </div>
  );
}

