import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function ProfileOverviewCardSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="space-y-6">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <Skeleton className="h-32 w-full rounded-none sm:h-36" />
          <div className="px-6 pb-6">
            <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <Skeleton className="size-20 shrink-0 rounded-full border-4 border-background sm:size-24" />
                <div className="space-y-2 pb-1">
                  <Skeleton className="h-6 w-44" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
              <Skeleton className="h-9 w-28 rounded-full" />
            </div>

            <div className="mt-6 space-y-2.5 border-t border-border/60 pt-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-36" />
          <div className="space-y-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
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
      <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="h-7 w-64 max-w-full" />
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
          <Skeleton className="h-9 w-36 rounded-md" />
        </div>

        <div className="space-y-2 border-t border-border/60 pt-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-16" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
            <Skeleton className="h-5 w-44" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-28 w-full rounded-xl" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
            <Skeleton className="h-9 w-32 rounded-full" />
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <Skeleton className="h-5 w-28" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-7 w-20 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
              <Skeleton className="h-7 w-16 rounded-full" />
              <Skeleton className="h-7 w-28 rounded-full" />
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
          className="space-y-3 rounded-xl border border-border/80 bg-zinc-50 p-4 dark:bg-zinc-900/50"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-14" />
            {item === 0 ? (
              <Skeleton className="h-4 w-16 rounded-full" />
            ) : null}
          </div>
          <Skeleton className="h-5 w-40" />
          <div className="flex items-center justify-between border-t border-border/50 pt-2">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-10" />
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
            <Skeleton className="h-4 w-28" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-24 rounded-full" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="ml-auto h-4 w-20" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-5 w-20 rounded-full" />
          </td>
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-32" />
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
          className="space-y-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="size-12 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36 max-w-full" />
              <Skeleton className="h-3.5 w-48 max-w-full" />
            </div>
            <Skeleton className="size-8 shrink-0 rounded-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="h-6 w-24 rounded-md" />
          </div>
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-8 flex-1 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ClientPublicProfileSkeleton({ label }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <Skeleton className="h-40 w-full rounded-none" />
        <div className="relative px-5 pb-6 pt-0 sm:px-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <Skeleton className="-mt-12 size-24 rounded-full border-4 border-background sm:size-28" />
              <div className="space-y-2 pb-1">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-7 w-52 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-9 w-32 rounded-full" />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/3" />
        </div>

        <aside className="space-y-8 lg:col-span-4">
          <div className="rounded-2xl border border-border p-5 sm:p-6 space-y-4">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-5 w-44" />
          </div>
          <div className="rounded-2xl border border-border p-5 sm:p-6 space-y-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}

export function ClientPublicProfilePageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans">
      <div className="h-16 border-b border-border bg-background" />
      <main className="flex-1">
        <section className="border-b border-[#0069D3]/15 bg-[#D0E1F8]/20 dark:border-white/10 dark:bg-zinc-950">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-4 h-9 w-64 max-w-full" />
            <Skeleton className="mt-2 h-5 w-44" />
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <ClientPublicProfileSkeleton />
        </div>
      </main>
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
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-3/4" />
      </div>

      <div className="space-y-3 border-t border-border/60 pt-4">
        <Skeleton className="h-3.5 w-24" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-7 w-20 rounded-md" />
          <Skeleton className="h-7 w-24 rounded-md" />
          <Skeleton className="h-7 w-16 rounded-md" />
          <Skeleton className="h-7 w-28 rounded-md" />
        </div>
      </div>

      <div className="space-y-3 border-t border-border/60 pt-4">
        <Skeleton className="h-3.5 w-32" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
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
      className="space-y-6 p-6"
    >
      <div className="space-y-4 rounded-2xl border border-border p-5">
        <Skeleton className="h-5 w-32" />
        <div className="flex items-center gap-3">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-border p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="size-5 shrink-0 rounded-sm" />
          <Skeleton className="h-6 w-48 max-w-full" />
        </div>
        <Skeleton className="h-4 w-28" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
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
      className="min-h-full bg-background font-sans"
    >
      <div className="w-full px-6 pt-8 pb-12 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-48 sm:h-9" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>

        <div className="mt-6 flex overflow-x-auto pb-1">
          <div className="flex w-full gap-1 rounded-full bg-[#F3F3F7] p-1 dark:bg-zinc-900/90">
            {[0, 1, 2, 3, 4].map((tab) => (
              <Skeleton key={tab} className="h-8 flex-1 rounded-full" />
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
