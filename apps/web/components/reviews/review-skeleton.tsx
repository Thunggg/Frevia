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
        <div className="h-fit rounded-xl border border-border p-5 sm:p-6">
          <Skeleton className="h-6 w-48 max-w-full" />
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-1.5 h-4 w-3/4" />

          <div className="mt-5 space-y-2">
            <Skeleton className="h-4 w-28" />
            <div className="flex gap-1.5">
              {[0, 1, 2, 3, 4].map((star) => (
                <Skeleton key={star} className="size-9 rounded-md" />
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-5">
            {[0, 1, 2].map((field) => (
              <div key={field} className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}

            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-28 w-full rounded-md" />
              <Skeleton className="h-3 w-20" />
            </div>

            <Skeleton className="h-9 w-36 rounded-md" />
          </div>
        </div>
      ) : null}

      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>

        <div className="space-y-4">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="rounded-xl border border-border p-5 sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-56 max-w-full" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="size-4 rounded-sm" />
                  <Skeleton className="h-5 w-8" />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                <Skeleton className="h-8 w-24 rounded-md" />
                <Skeleton className="h-8 w-20 rounded-md" />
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
      className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-16"
    >
      <Skeleton className="size-9 rounded-full" />
      <Skeleton className="mt-3 h-5 w-52 max-w-full" />
      <Skeleton className="mt-2 h-4 w-72 max-w-full" />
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
      <div className="rounded-xl border border-border p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Skeleton className="mt-0.5 size-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-6 w-52 max-w-full" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      </div>

      {showWorkspace ? <ReviewWorkspaceSkeleton /> : <ReviewPromptSkeleton />}
    </div>
  );
}

export function FreelancerReviewsSkeleton({ label }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-5">
      <div className="flex items-center gap-3 border-b border-border pb-5">
        <Skeleton className="size-6 shrink-0 rounded-sm" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>

      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="space-y-3 rounded-xl border border-border p-4"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-32 max-w-full" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-4 w-14 shrink-0" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
