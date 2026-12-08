import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function FreelancerBookmarksLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div>
            <Skeleton className="mb-2 h-8 w-48 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-4 w-72 max-w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <Skeleton className="h-7 w-24 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        {/* Controls skeleton matching BookmarksContent */}
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Skeleton className="h-10 w-full max-w-md rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-9 w-56 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-9 w-28 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          </div>
        </div>

        {/* List skeleton */}
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                  <Skeleton className="h-5 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                </div>
                <Skeleton className="size-9 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
              <Skeleton className="mb-2 h-6 w-3/4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="mb-4 h-4 w-1/3 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-4 dark:border-white/10">
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                  <Skeleton className="h-6 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                </div>
                <Skeleton className="h-9 w-24 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
