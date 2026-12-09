import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export function ReviewWorkspaceSkeleton({
  label,
  showEditor = true,
}: {
  label?: string;
  showEditor?: boolean;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={`grid gap-8 ${showEditor ? "lg:grid-cols-[360px_minmax(0,1fr)]" : ""}`}
    >
      {showEditor ? (
        <div className="h-fit rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
          <Skeleton className="h-6 w-48 max-w-full rounded-none" />
          <Skeleton className="mt-2 h-4 w-full rounded-none" />
          <Skeleton className="mt-1.5 h-4 w-3/4 rounded-none" />

          <div className="mt-5 space-y-2">
            <Skeleton className="h-4 w-28 rounded-none" />
            <div className="flex gap-1.5">
              {[0, 1, 2, 3, 4].map((star) => (
                <Skeleton key={star} className="size-9 rounded-none" />
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-5">
            {[0, 1, 2].map((field) => (
              <div key={field} className="space-y-2">
                <Skeleton className="h-4 w-28 rounded-none" />
                <Skeleton className="h-10 w-full rounded-none" />
              </div>
            ))}

            <div className="space-y-2">
              <Skeleton className="h-4 w-24 rounded-none" />
              <Skeleton className="h-28 w-full rounded-none" />
              <Skeleton className="h-3 w-20 rounded-none" />
            </div>

            <Skeleton className="h-9 w-36 rounded-none" />
          </div>
        </div>
      ) : null}

      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-44 rounded-none" />
          <Skeleton className="h-5 w-20 rounded-none" />
        </div>

        <div className="space-y-4">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-56 max-w-full rounded-none" />
                  <Skeleton className="h-3 w-32 rounded-none" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="size-4 rounded-none" />
                  <Skeleton className="h-5 w-8 rounded-none" />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <Skeleton className="h-4 w-full rounded-none" />
                <Skeleton className="h-4 w-5/6 rounded-none" />
                <Skeleton className="h-4 w-2/3 rounded-none" />
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-[#090a0c]/10 pt-4 dark:border-white/10">
                <Skeleton className="h-8 w-24 rounded-none" />
                <Skeleton className="h-8 w-20 rounded-none" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReviewPromptSkeleton({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="flex flex-col items-center rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-16 dark:border-white/15 dark:bg-[#121416]"
    >
      <Skeleton className="size-9 rounded-none" />
      <Skeleton className="mt-3 h-5 w-52 max-w-full rounded-none" />
      <Skeleton className="mt-2 h-4 w-72 max-w-full rounded-none" />
    </div>
  );
}

export function ReviewManagerSkeleton({
  showWorkspace = true,
}: {
  showWorkspace?: boolean;
}) {
  return (
    <div className="space-y-8" role="status" aria-busy="true">
      <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
        <div className="flex items-start gap-3">
          <Skeleton className="mt-0.5 size-9 shrink-0 rounded-none" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-6 w-52 max-w-full rounded-none" />
            <Skeleton className="h-4 w-80 max-w-full rounded-none" />
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <Skeleton className="h-4 w-36 rounded-none" />
          <Skeleton className="h-10 w-full rounded-none" />
        </div>
      </div>

      {showWorkspace ? <ReviewWorkspaceSkeleton /> : <ReviewPromptSkeleton />}
    </div>
  );
}

export function FreelancerReviewsSkeleton({ label }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-5">
      <div className="flex items-center gap-3 border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
        <Skeleton className="size-6 shrink-0 rounded-none" />
        <Skeleton className="h-8 w-20 rounded-none" />
        <Skeleton className="h-4 w-24 rounded-none" />
      </div>

      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="size-9 shrink-0 rounded-none" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-32 max-w-full rounded-none" />
              <Skeleton className="h-3 w-20 rounded-none" />
            </div>
            <Skeleton className="h-4 w-14 shrink-0 rounded-none" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-full rounded-none" />
            <Skeleton className="h-3.5 w-4/5 rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}
