import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function SavedSearchDetailLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:px-8">
          <Skeleton className="mb-4 h-8 w-32 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <div className="flex items-center gap-4">
            <Skeleton className="size-12 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
              <Skeleton className="h-8 w-64 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
          <Skeleton className="mb-6 h-5 w-36 rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-16 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-[#090a0c]/10 pt-5 dark:border-white/10">
            <Skeleton className="h-6 w-28 rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]" />
            <Skeleton className="h-10 w-48 rounded-none bg-[#090a0c]/10 dark:bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
