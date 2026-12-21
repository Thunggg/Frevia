import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function ForumCategoryLoading() {
  return (
    <div className="min-h-dvh bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <Skeleton className="mb-5 h-4 w-56 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-10 w-72 max-w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="mt-3 h-4 w-96 max-w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="mt-3 h-4 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Skeleton className="h-11 w-full max-w-md rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          <div className="flex gap-2">
            <Skeleton className="h-11 w-28 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-11 w-28 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-11 w-[120px] rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="order-2 lg:order-1 lg:col-span-4">
            <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
              <Skeleton className="h-5 w-40 rounded-none" />
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-start gap-3 py-2">
                  <Skeleton className="size-7 shrink-0 rounded-none" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-4/5 rounded-none" />
                    <Skeleton className="h-3 w-24 rounded-none" />
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <div className="order-1 lg:order-2 lg:col-span-8">
            <Skeleton className="mb-4 h-4 w-48 rounded-none" />
            <div className="divide-y divide-[#090a0c]/12 border-y border-[#090a0c]/12 dark:divide-white/10 dark:border-white/10">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="space-y-3 px-3 py-6 sm:px-5 sm:py-7">
                  <Skeleton className="h-6 w-3/5 rounded-none" />
                  <Skeleton className="h-4 w-full rounded-none" />
                  <Skeleton className="h-4 w-4/5 rounded-none" />
                  <div className="flex items-center gap-3 pt-1">
                    <Skeleton className="size-8 rounded-none" />
                    <Skeleton className="h-4 w-28 rounded-none" />
                    <Skeleton className="h-4 w-24 rounded-none" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
