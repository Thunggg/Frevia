import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function VirtualPaymentCardSkeleton() {
  return (
    <div className="relative flex min-h-[188px] w-full flex-col justify-between overflow-hidden rounded-none border border-white/15 bg-[#090a0c] p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-24 rounded-none bg-white/15" />
          <Skeleton className="h-4 w-14 rounded-none bg-white/10" />
        </div>
        <Skeleton className="h-3.5 w-12 rounded-none bg-white/15" />
      </div>

      <Skeleton className="my-3 h-5 w-52 rounded-none bg-white/15" />

      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-16 rounded-none bg-white/10" />
          <Skeleton className="h-4 w-32 rounded-none bg-white/15" />
        </div>
        <Skeleton className="h-6 w-12 rounded-none bg-white/15" />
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
            <Skeleton className="h-4 w-16 rounded-none" />
          </td>
          <td className="px-3 py-3.5">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32 rounded-none" />
              <Skeleton className="h-3 w-48 max-w-full rounded-none" />
            </div>
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-4 w-20 rounded-none" />
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-4 w-16 rounded-none" />
          </td>
          <td className="px-3 py-3.5 whitespace-nowrap">
            <Skeleton className="h-5 w-20 rounded-none" />
          </td>
          <td className="px-3 py-3.5 text-right whitespace-nowrap">
            <Skeleton className="ml-auto h-7 w-16 rounded-none" />
          </td>
        </tr>
      ))}
    </>
  );
}

export function BillingPaymentsPageSkeleton() {
  return (
    <div className="min-h-full bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#121416]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <Skeleton className="h-8 w-48 rounded-none sm:h-9" />
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-8 sm:px-8 lg:px-10">
        {/* Top Row: Card + 2x2 KPI Grid Skeleton */}
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-5 w-32 rounded-none" />
                <Skeleton className="h-4 w-28 rounded-none" />
              </div>
              <VirtualPaymentCardSkeleton />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px border border-[#090a0c]/12 bg-[#090a0c]/12 lg:col-span-7 dark:border-white/10 dark:bg-white/10">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between gap-2 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]"
              >
                <Skeleton className="h-3.5 w-24 rounded-none" />
                <Skeleton className="h-7 w-28 rounded-none" />
                <Skeleton className="h-3 w-32 rounded-none" />
              </div>
            ))}
          </div>
        </div>

        {/* Analytics Charts Row Skeleton (Bar Chart + Breakdown Donut) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-8 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-44 rounded-none" />
              <Skeleton className="h-7 w-24 rounded-none" />
            </div>
            <Skeleton className="h-52 w-full rounded-none" />
          </div>

          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-4 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-4 w-36 rounded-none" />
            <div className="flex items-center justify-center py-2">
              <Skeleton className="size-36 rounded-full" />
            </div>
            <div className="space-y-2.5">
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-4/5 rounded-none" />
            </div>
          </div>
        </div>

        {/* Bottom Section: Filter Bar + Transactions Table Skeleton */}
        <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-40 rounded-none" />
              <Skeleton className="h-5 w-8 rounded-none" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-8 w-28 rounded-none" />
              <Skeleton className="h-8 w-24 rounded-none" />
              <Skeleton className="h-8 w-24 rounded-none" />
              <Skeleton className="size-8 rounded-none" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#090a0c]/12 dark:border-white/10">
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-20 rounded-none" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-24 rounded-none" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-14 rounded-none" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-16 rounded-none" />
                  </th>
                  <th className="px-3 py-2.5">
                    <Skeleton className="h-3.5 w-14 rounded-none" />
                  </th>
                  <th className="px-3 py-2.5 text-right">
                    <Skeleton className="ml-auto h-3.5 w-12 rounded-none" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#090a0c]/10 dark:divide-white/10">
                <TransactionTableSkeletonRows rows={5} />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
