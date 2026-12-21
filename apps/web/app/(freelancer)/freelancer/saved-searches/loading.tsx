import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function FreelancerSavedSearchesLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
          <Skeleton className="mb-2 h-8 w-56 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <Skeleton className="h-4 w-80 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        {/* Controls skeleton */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-10 w-full rounded-none bg-[#f4f5f7] sm:w-80 dark:bg-[#1a1d21]" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-32 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-9 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          </div>
        </div>

        {/* Grid skeleton */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex min-h-56 flex-col rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
            >
              <div className="mb-4 flex items-start justify-between">
                <Skeleton className="size-10 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="h-4 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              </div>
              <Skeleton className="mb-3 h-6 w-3/4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <div className="mb-6 flex gap-1.5">
                <Skeleton className="h-5 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="h-5 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
              <div className="mt-auto space-y-2">
                <Skeleton className="h-9 w-full rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
                <Skeleton className="h-8 w-full rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
