import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function ProfileOverviewCardSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]"
    >
      {/* Left summary sidebar matching ClientProfileOverview & FreelancerProfileOverview */}
      <aside className="space-y-6 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 sm:p-7 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex items-start justify-between gap-4">
          <Skeleton className="size-24 shrink-0 rounded-none" />
          <Skeleton className="size-9 shrink-0 rounded-none" />
        </div>

        <div className="space-y-2.5">
          <Skeleton className="h-7 w-44 rounded-none" />
          <Skeleton className="h-4 w-36 rounded-none" />
          <Skeleton className="h-3.5 w-48 rounded-none" />
          <div className="flex flex-wrap gap-2 pt-2">
            <Skeleton className="h-5 w-20 rounded-none" />
            <Skeleton className="h-5 w-24 rounded-none" />
          </div>
        </div>

        <div className="space-y-3 border-t border-[#090a0c]/12 pt-6 dark:border-white/10">
          <div className="flex justify-between gap-3">
            <Skeleton className="h-3.5 w-28 rounded-none" />
            <Skeleton className="h-3.5 w-10 rounded-none" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-none" />
          <Skeleton className="h-3.5 w-40 rounded-none" />
        </div>
      </aside>

      {/* Right main panels */}
      <div className="min-w-0 space-y-6">
        <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 sm:p-7 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-40 rounded-none" />
            <Skeleton className="h-8 w-20 rounded-none" />
          </div>
          <div className="space-y-2.5 pt-1">
            <Skeleton className="h-4 w-full rounded-none" />
            <Skeleton className="h-4 w-5/6 rounded-none" />
            <Skeleton className="h-4 w-2/3 rounded-none" />
          </div>
        </div>

        <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 sm:p-7 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-44 rounded-none" />
            <Skeleton className="h-8 w-24 rounded-none" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24 rounded-none" />
              <Skeleton className="h-4 w-36 rounded-none" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24 rounded-none" />
              <Skeleton className="h-4 w-40 rounded-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FreelancerProfessionalSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="space-y-8"
    >
      <div className="space-y-5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-none" />
              <Skeleton className="h-5 w-24 rounded-none" />
            </div>
            <Skeleton className="h-7 w-64 max-w-full rounded-none" />
            <Skeleton className="h-3.5 w-80 max-w-full rounded-none" />
          </div>
          <Skeleton className="h-9 w-36 rounded-none" />
        </div>

        <div className="space-y-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-32 rounded-none" />
            <Skeleton className="h-3.5 w-16 rounded-none" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-none" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div className="space-y-5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-5 w-44 rounded-none" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-none" />
              <Skeleton className="h-10 w-full rounded-none" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-24 rounded-none" />
              <Skeleton className="h-28 w-full rounded-none" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 w-full rounded-none" />
              <Skeleton className="h-10 w-full rounded-none" />
            </div>
            <Skeleton className="h-9 w-32 rounded-none" />
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-5 w-32 rounded-none" />
            <Skeleton className="h-24 w-full rounded-none" />
            <Skeleton className="h-9 w-full rounded-none" />
          </div>

          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-5 w-28 rounded-none" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-7 w-20 rounded-none" />
              <Skeleton className="h-7 w-24 rounded-none" />
              <Skeleton className="h-7 w-16 rounded-none" />
              <Skeleton className="h-7 w-28 rounded-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SavedCardsSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3"
    >
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-14 rounded-none" />
            {item === 0 ? (
              <Skeleton className="h-4 w-16 rounded-none" />
            ) : null}
          </div>
          <Skeleton className="h-5 w-40 rounded-none" />
          <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-2 dark:border-white/10">
            <Skeleton className="h-3 w-12 rounded-none" />
            <Skeleton className="h-3 w-10 rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TransactionsRowsSkeleton() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, index) => (
        <tr key={index}>
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-28 rounded-none" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-24 rounded-none" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="ml-auto h-4 w-20 rounded-none" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-20 rounded-none" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-32 rounded-none" />
          </td>
        </tr>
      ))}
    </>
  );
}

export function ClientFavoritesGridSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="mt-4 grid gap-3 sm:grid-cols-2"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="size-12 shrink-0 rounded-none" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36 max-w-full rounded-none" />
              <Skeleton className="h-3.5 w-48 max-w-full rounded-none" />
            </div>
            <Skeleton className="size-8 shrink-0 rounded-none" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-none" />
            <Skeleton className="h-6 w-24 rounded-none" />
          </div>
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-8 flex-1 rounded-none" />
            <Skeleton className="h-8 w-24 rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FreelancerProfileSheetSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="space-y-6"
    >
      <div className="space-y-2.5">
        <Skeleton className="h-3.5 w-28 rounded-none" />
        <Skeleton className="h-4 w-full rounded-none" />
        <Skeleton className="h-4 w-5/6 rounded-none" />
        <Skeleton className="h-4 w-3/4 rounded-none" />
      </div>

      <div className="space-y-3 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
        <Skeleton className="h-3.5 w-24 rounded-none" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-7 w-20 rounded-none" />
          <Skeleton className="h-7 w-24 rounded-none" />
          <Skeleton className="h-7 w-16 rounded-none" />
          <Skeleton className="h-7 w-28 rounded-none" />
        </div>
      </div>

      <div className="space-y-3 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
        <Skeleton className="h-3.5 w-32 rounded-none" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-2/3 rounded-none" />
          <Skeleton className="h-4 w-1/2 rounded-none" />
        </div>
      </div>
    </div>
  );
}

export function ClientProfileSheetSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="space-y-5 p-6"
    >
      <div className="space-y-4 rounded-none border border-[#090a0c]/12 p-5 dark:border-white/10">
        <Skeleton className="h-5 w-32 rounded-none" />
        <div className="flex items-center gap-3">
          <Skeleton className="size-16 shrink-0 rounded-none" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40 rounded-none" />
            <Skeleton className="h-3.5 w-28 rounded-none" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-full rounded-none" />
          <Skeleton className="h-4 w-4/5 rounded-none" />
        </div>
      </div>

      <div className="space-y-4 rounded-none border border-[#090a0c]/12 p-5 dark:border-white/10">
        <div className="flex items-center gap-3">
          <Skeleton className="size-5 shrink-0 rounded-none" />
          <Skeleton className="h-6 w-48 max-w-full rounded-none" />
        </div>
        <Skeleton className="h-4 w-28 rounded-none" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full rounded-none" />
          <Skeleton className="h-4 w-5/6 rounded-none" />
          <Skeleton className="h-4 w-2/3 rounded-none" />
        </div>
      </div>
    </div>
  );
}

export function ProfileTabsPageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-8 pb-12 sm:px-8 lg:px-10">
        <div className="flex flex-col gap-4 border-b border-[#090a0c]/12 pb-6 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-52 rounded-none sm:h-9" />
        </div>

        <div className="mt-6 flex overflow-x-auto pb-1">
          <div className="flex w-full gap-1.5 border border-[#090a0c]/12 bg-[#f4f5f7] p-1 dark:border-white/10 dark:bg-[#121416]">
            {[0, 1, 2, 3, 4, 5].map((tab) => (
              <Skeleton key={tab} className="h-8 flex-1 rounded-none" />
            ))}
          </div>
        </div>

        <div className="mt-6">
          <ProfileOverviewCardSkeleton />
        </div>
      </div>
    </div>
  );
}
