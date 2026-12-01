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
    <div className="space-y-3 font-sans" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="rounded-xl border border-border bg-card p-5 space-y-3"
        >
          {/* Row 1: status badge + posted time + proposals count + bookmark button */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-5 w-16 rounded-md" />
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-3.5 w-20 rounded-md" />
            </div>
            <Skeleton className="size-8 shrink-0 rounded-lg" />
          </div>

          {/* Row 2: job title + apply button */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <Skeleton className="h-6 w-3/4 rounded-md" />
            <Skeleton className="h-7 w-24 shrink-0 rounded-full" />
          </div>

          {/* Row 3: budget & dates */}
          <div className="flex flex-wrap items-center gap-4">
            <Skeleton className="h-4 w-44 rounded-md" />
            <Skeleton className="h-3.5 w-28 rounded-md" />
          </div>

          {/* Row 4: 2-line description summary */}
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-full rounded-md" />
            <Skeleton className="h-3.5 w-5/6 rounded-md" />
          </div>

          {/* Row 5: skills and category pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-md" />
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
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-48 rounded-md" />
            <div className="flex flex-wrap items-center gap-1.5">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="size-8 rounded-full" />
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
          className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5"
        >
          <div>
            <div className="flex items-start gap-3.5">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                <Skeleton className="h-4 w-3/4 rounded-md" />
                <Skeleton className="h-3.5 w-1/2 rounded-md" />
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <Skeleton className="h-3.5 w-full rounded-md" />
              <Skeleton className="h-3.5 w-11/12 rounded-md" />
              <Skeleton className="h-3.5 w-2/3 rounded-md" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
            <Skeleton className="h-4 w-28 rounded-md" />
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
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <Skeleton className="size-14 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-3 w-24 rounded-md" />
          </div>
        </div>

        <div className="space-y-2 border-t border-border/60 pt-2">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-28 rounded-md" />
            <Skeleton className="size-3.5 rounded-sm" />
          </div>
          <Skeleton className="h-3.5 w-16 rounded-md" />
        </div>

        <div className="space-y-2 border-t border-border/60 pt-2">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-32 rounded-md" />
            <Skeleton className="h-3 w-8 rounded-md" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      </div>

      {/* Identity Verification Card */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Skeleton className="size-5 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-full rounded-md" />
          <Skeleton className="h-3 w-4/5 rounded-md" />
        </div>
        <Skeleton className="h-3.5 w-28 rounded-md" />
      </div>

      {/* Reach More Clients Card */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-36 rounded-md" />
          <Skeleton className="size-4 rounded-sm" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex items-center justify-between py-1">
              <Skeleton className="h-3.5 w-28 rounded-md" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-10 rounded-full" />
                <Skeleton className="size-3.5 rounded-sm" />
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
      className="flex flex-1 flex-col bg-background font-sans"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-4 sm:px-6 lg:px-8">
        {/* Hero Banner */}
        <Skeleton className="h-36 w-full rounded-2xl sm:h-52 md:h-60" />

        {/* Search Input */}
        <div className="pt-1">
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>

        {/* 5 Tabs Row */}
        <div className="flex items-center gap-6 overflow-hidden border-b border-border pt-2 pb-3">
          <Skeleton className="h-4 w-24 shrink-0 rounded-md" />
          <Skeleton className="h-4 w-24 shrink-0 rounded-md" />
          <Skeleton className="h-4 w-28 shrink-0 rounded-md" />
          <Skeleton className="h-4 w-22 shrink-0 rounded-md" />
          <Skeleton className="h-4 w-24 shrink-0 rounded-md" />
        </div>

        {/* Two-Column Home Content */}
        <div className="flex flex-col items-start gap-6 pt-2 lg:flex-row">
          <div className="w-full min-w-0 flex-1 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <Skeleton className="h-3.5 w-52 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-lg" />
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
      className="grid gap-4 font-sans sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-3/4 rounded-md" />
              <Skeleton className="h-3 w-20 rounded-md" />
            </div>
          </div>
          <Skeleton className="size-4 shrink-0 rounded-sm" />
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
      className="mt-4 grid gap-4 font-sans sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="size-11 rounded-xl" />
              <Skeleton className="h-6 w-20 rounded-md" />
            </div>
            <Skeleton className="mt-5 h-5 w-2/3 rounded-md" />
            <div className="mt-3 space-y-1.5">
              <Skeleton className="h-3.5 w-full rounded-md" />
              <Skeleton className="h-3.5 w-5/6 rounded-md" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3.5 w-28 rounded-md" />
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
      className="flex flex-1 flex-col bg-background pb-20 font-sans"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Hero section */}
        <section className="rounded-2xl border border-border bg-muted/30 px-5 py-8 text-center sm:px-8 sm:py-10">
          <Skeleton className="mx-auto h-6 w-32 rounded-full" />
          <Skeleton className="mx-auto mt-3 h-9 w-72 max-w-full rounded-md sm:w-96" />
          <Skeleton className="mx-auto mt-3 h-4 w-80 max-w-full rounded-md sm:w-[28rem]" />
          <div className="mx-auto mt-6 max-w-2xl">
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </section>

        {/* Popular Categories */}
        <section className="mt-10">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-44 rounded-md" />
              <Skeleton className="h-3.5 w-64 rounded-md" />
            </div>
            <Skeleton className="h-3.5 w-20 rounded-md" />
          </div>
          <PopularCategoriesGridSkeleton />
        </section>

        {/* All Categories */}
        <section className="mt-12">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-40 rounded-md" />
              <Skeleton className="h-3.5 w-72 rounded-md" />
            </div>
            <Skeleton className="h-3.5 w-20 rounded-md" />
          </div>
          <div className="mt-4">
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
      className="flex flex-1 flex-col bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] font-sans"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-24 rounded-md" />
          <Skeleton className="h-3.5 w-32 rounded-md" />
        </div>

        {/* Category Info Card */}
        <section className="mt-4 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-3xl flex-1 space-y-2.5">
              <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-20 rounded-md" />
                <Skeleton className="h-3.5 w-16 rounded-md" />
              </div>
              <Skeleton className="h-8 w-64 max-w-full rounded-md" />
              <Skeleton className="h-4 w-full max-w-xl rounded-md" />
            </div>
            <Skeleton className="h-9 w-36 shrink-0 rounded-lg" />
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center">
            <Skeleton className="h-9 flex-1 rounded-lg" />
            <Skeleton className="h-9 w-24 shrink-0 rounded-lg" />
          </div>
        </section>

        {/* Jobs Section */}
        <section className="mt-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Skeleton className="h-6 w-40 rounded-md" />
            <Skeleton className="h-3.5 w-16 rounded-md" />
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
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="size-1.5 rounded-full" />
                <Skeleton className="h-3.5 w-20 rounded-md" />
                <Skeleton className="h-3.5 w-24 rounded-md" />
                <Skeleton className="h-3.5 w-28 rounded-md" />
              </div>
              <Skeleton className="mt-2 h-6 w-3/4 rounded-md" />
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                <Skeleton className="h-3.5 w-24 rounded-md" />
                <Skeleton className="h-3.5 w-28 rounded-md" />
              </div>
            </div>
            <Skeleton className="h-8 w-20 shrink-0 rounded-lg" />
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
      className="flex min-h-0 flex-1 flex-col bg-background font-sans"
      aria-busy="true"
    >
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="border-b border-border pb-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-8 w-44 rounded-md sm:h-9 sm:w-52" />
              <Skeleton className="h-4 w-72 max-w-full rounded-md" />
            </div>
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
        </div>

        {/* Status Filter Tabs Bar */}
        <div className="mt-5 flex items-center gap-1.5 overflow-hidden rounded-xl border border-border bg-card p-1.5">
          <Skeleton className="h-7 w-14 shrink-0 rounded-lg" />
          <Skeleton className="h-7 w-16 shrink-0 rounded-lg" />
          <Skeleton className="h-7 w-20 shrink-0 rounded-lg" />
          <Skeleton className="h-7 w-16 shrink-0 rounded-lg" />
          <Skeleton className="h-7 w-20 shrink-0 rounded-lg" />
          <Skeleton className="h-7 w-22 shrink-0 rounded-lg" />
          <Skeleton className="h-7 w-18 shrink-0 rounded-lg" />
        </div>

        {/* Proposals List */}
        <div className="mt-5">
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
      className="flex min-h-0 flex-1 flex-col bg-background font-sans"
      aria-busy="true"
    >
      {/* Header summary band */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          <Skeleton className="h-4 w-32 rounded-md" />
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-8 w-3/4 max-w-xl rounded-md" />
              <Skeleton className="h-3.5 w-44 rounded-md" />
            </div>
            <Skeleton className="h-4 w-24 shrink-0 rounded-md" />
          </div>
        </div>
      </section>

      {/* Main form & summary sidebar */}
      <div className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:px-8">
        <section className="space-y-5">
          <Skeleton className="h-6 w-40 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-52 w-full rounded-md" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24 rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          </div>
        </section>

        <aside className="h-fit space-y-4 rounded-xl border border-border p-5">
          <Skeleton className="h-5 w-32 rounded-md" />
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-20 rounded-md" />
              <Skeleton className="h-4 w-24 rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-4 w-20 rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-4 w-28 rounded-md" />
            </div>
          </div>
          <Skeleton className="mt-2 h-9 w-full rounded-md" />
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
      className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 font-sans sm:px-6 lg:px-8"
      aria-busy="true"
    >
      {/* Breadcrumb + Search bar */}
      <div className="space-y-3">
        <Skeleton className="h-3.5 w-44 rounded-md" />
        <Skeleton className="h-12 w-full rounded-full" />
      </div>

      {/* Toolbar (Save Search + Sort) */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pt-2 pb-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </div>

      {/* Filters sidebar / column + Job Cards */}
      <div className="flex flex-col gap-6 lg:flex-row">
        <aside className="hidden w-64 shrink-0 space-y-5 lg:block">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="space-y-2 border-b border-border/60 pb-4">
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-3.5 w-36 rounded-md" />
              <Skeleton className="h-3.5 w-32 rounded-md" />
            </div>
          ))}
        </aside>
        <div className="min-w-0 flex-1">
          <JobCardListSkeleton />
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
    <div className="flex min-h-dvh flex-col bg-background font-sans" aria-busy="true">
      {/* Guest Header Bar */}
      <div className="border-b border-border/80 bg-background/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Skeleton className="h-8 w-24 rounded-md" />
            <div className="hidden items-center gap-3 md:flex">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-md" />
            <Skeleton className="h-9 w-24 rounded-none" />
          </div>
        </div>
      </div>

      <main className="flex-1 pt-6 pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Toolbar */}
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3 sm:flex-nowrap">
              <Skeleton className="h-10 min-w-[220px] max-w-md flex-1 rounded-xl" />
              <Skeleton className="h-10 w-28 shrink-0 rounded-xl" />
              <Skeleton className="h-4 w-24 rounded-md" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Skeleton className="h-10 w-32 rounded-xl" />
              <Skeleton className="h-10 w-28 rounded-xl" />
              <Skeleton className="h-10 w-28 rounded-xl" />
            </div>
          </div>

          <JobCardListSkeleton />
        </div>
      </main>
    </div>
  );
}

