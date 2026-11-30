import { ReviewManagerSkeleton } from "@/components/reviews/review-skeleton";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function ClientReviewsLoading() {
  return (
    <div className="min-h-full bg-background">
      <header className="border-b border-border px-6 pb-6 pt-8 lg:px-8">
        <Skeleton className="h-8 w-44 sm:h-9" />
        <Skeleton className="mt-2 h-5 w-full max-w-2xl" />
      </header>
      <div className="mx-auto w-full max-w-7xl px-6 py-8 lg:px-8">
        <ReviewManagerSkeleton />
      </div>
    </div>
  );
}
