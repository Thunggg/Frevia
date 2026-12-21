import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

// Skeleton mô phỏng đúng layout trang post detail:
// breadcrumb hero + bài viết (title/author/content/actions/comments) + sidebar bài liên quan.
export function PostDetailSkeleton() {
  return (
    <div className="min-h-full bg-[#ffffff] dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-3.5 w-10 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <span className="text-[#090a0c]/25 dark:text-white/25">/</span>
            <Skeleton className="h-3.5 w-24 max-w-[120px] rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <span className="text-[#090a0c]/25 dark:text-white/25">/</span>
            <Skeleton className="h-3.5 w-40 max-w-[180px] rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          </div>
          <div className="mt-4 flex items-center gap-1.5">
            <Skeleton className="h-3.5 w-20 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            <Skeleton className="h-3.5 w-24 rounded-none bg-[#0069d3]/20" />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-10 lg:py-12">
        <div className="flex flex-col gap-10 lg:flex-row">
          <article className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-4">
              <Skeleton className="h-8 w-3/4 max-w-xl rounded-none bg-[#090a0c]/8 sm:h-9 dark:bg-white/8" />
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Skeleton className="h-7 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                <Skeleton className="h-7 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3 border-b border-[#090a0c]/12 pb-6 dark:border-white/10">
              <Skeleton className="size-10 shrink-0 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <Skeleton className="h-3 w-40 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              </div>
            </div>

            <div className="mt-8 max-w-prose space-y-3">
              <Skeleton className="h-4 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-11/12 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-4/5 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-4 w-2/3 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2 border-y border-[#090a0c]/12 py-3 dark:border-white/10">
              <Skeleton className="h-8 w-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <Skeleton className="h-8 w-12 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              <Skeleton className="h-8 w-20 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            </div>

            <div className="mt-2">
              <Skeleton className="h-7 w-36 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            </div>

            <div className="mt-10 space-y-6">
              <div className="flex items-center gap-2.5 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
                <Skeleton className="size-4 rounded-none bg-[#0069d3]/20" />
                <Skeleton className="h-5 w-24 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <Skeleton className="h-5 w-7 rounded-none bg-[#0069d3]/15" />
              </div>

              <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#121416] sm:p-5">
                <div className="flex gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-24 w-full rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                    <div className="flex items-center justify-between gap-3">
                      <Skeleton className="h-3 w-40 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                      <Skeleton className="h-9 w-24 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {Array.from({ length: 2 }).map((_, index) => (
                  <div
                    key={index}
                    className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#121416]"
                  >
                    <div className="px-4 py-4 sm:px-5">
                      <div className="flex gap-3">
                        <Skeleton className="size-8 shrink-0 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <Skeleton className="h-3.5 w-1/3 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                          <Skeleton className="h-3 w-full rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                          <Skeleton className="h-3 w-4/5 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                          <div className="flex items-center gap-2 pt-1">
                            <Skeleton className="h-6 w-14 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                            <Skeleton className="h-6 w-14 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>

          <aside className="w-full shrink-0 lg:w-72 lg:pt-10">
            <div className="lg:sticky lg:top-20">
              <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#121416]">
                <Skeleton className="mb-4 h-4 w-32 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="flex gap-3">
                      <Skeleton className="size-8 shrink-0 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-3/4 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                        <Skeleton className="h-2.5 w-1/2 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                      </div>
                    </div>
                  ))}
                </div>
                <Skeleton className="mt-3 h-8 w-full rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
