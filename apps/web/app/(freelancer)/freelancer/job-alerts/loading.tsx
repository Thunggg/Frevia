import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function JobAlertsLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-8 w-56 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-96 max-w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <Skeleton className="h-10 w-36 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <Skeleton className="mb-6 h-10 w-full rounded-none bg-[#f4f5f7] sm:w-80 dark:bg-[#1a1d21]" />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="flex min-h-60 flex-col space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
            >
              <div className="flex items-start justify-between">
                <Skeleton className="h-5 w-40 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <Skeleton className="h-5 w-9 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
              <Skeleton className="h-4 w-52 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <div className="flex gap-1.5">
                <Skeleton className="h-5 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="h-5 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-[#090a0c]/10 pt-4 dark:border-white/10">
                <Skeleton className="mr-2 h-8 flex-1 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="mr-1 size-8 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="size-8 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
