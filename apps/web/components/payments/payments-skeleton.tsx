import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function VirtualPaymentCardSkeleton() {
  return (
    <div className="relative flex min-h-[188px] w-full flex-col justify-between overflow-hidden rounded-xl border border-zinc-800/80 bg-gradient-to-br from-[#232326] via-[#151517] to-[#0B0B0D] p-5 ring-1 ring-white/10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-24 bg-white/15" />
          <Skeleton className="h-4 w-14 rounded-full bg-white/10" />
        </div>
        <Skeleton className="h-3.5 w-12 bg-white/15" />
      </div>

      <Skeleton className="my-3 h-5 w-52 bg-white/15" />

      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-16 bg-white/10" />
          <Skeleton className="h-4 w-32 bg-white/15" />
        </div>
        <Skeleton className="h-6 w-12 bg-white/15" />
      </div>
    </div>
  );
}

export function TransactionTableSkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, idx) => (
        <tr key={idx}>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-4 w-16" />
          </td>
          <td className="px-3 py-3.5">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-4 w-20" />
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-4 w-16" />
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-5 w-20 rounded-full" />
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap text-right">
            <Skeleton className="ml-auto h-7 w-16 rounded-lg" />
          </td>
        </tr>
      ))}
    </>
  );
}

export function BillingPaymentsPageSkeleton() {
  return (
    <div className="min-h-full bg-background font-sans">
      <section className="border-b border-border bg-background">
        <div className="px-6 pt-8 pb-6 lg:px-8 max-w-7xl mx-auto">
          <Skeleton className="h-8 w-48 sm:h-9" />
        </div>
      </section>

      <div className="px-6 py-8 lg:px-8 max-w-7xl mx-auto space-y-5">
        {/* Top Row: Card + Overview Usage Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full flex flex-col justify-between gap-4 rounded-sm border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-28" />
              </div>
              <VirtualPaymentCardSkeleton />
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full flex flex-col justify-between gap-4 rounded-sm border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
              <Skeleton className="h-5 w-40" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 p-4 gap-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <Skeleton className="size-8 rounded-lg shrink-0" />
                      <Skeleton className="h-4 w-28" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-3.5 w-20" />
                      </div>
                      <Skeleton className="h-1.5 w-full rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section: Filter Bar + Transactions Table Skeleton */}
        <div className="rounded-sm border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-8 rounded-full" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-8 w-28 rounded-lg" />
              <Skeleton className="h-8 w-24 rounded-lg" />
              <Skeleton className="h-8 w-24 rounded-lg" />
              <Skeleton className="size-8 rounded-lg" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-zinc-800">
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-20" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-24" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-14" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-16" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-14" />
                  </th>
                  <th className="px-3 py-2.5 text-right">
                    <Skeleton className="ml-auto h-3.5 w-12" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                <TransactionTableSkeletonRows rows={5} />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
