import { ReviewManagerSkeleton } from "@/components/reviews/review-skeleton";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

export default function ClientReviewsLoading() {
  return (
    <div className="min-h-full bg-[#ffffff] dark:bg-[#090a0c]">
      <header className="border-b border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#121416]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <Skeleton className="h-8 w-44 rounded-none bg-[#090a0c]/8 dark:bg-white/8 sm:h-9" />
          <Skeleton className="mt-2 h-5 w-full max-w-2xl rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <ReviewManagerSkeleton />
      </div>
    </div>
  );
}
