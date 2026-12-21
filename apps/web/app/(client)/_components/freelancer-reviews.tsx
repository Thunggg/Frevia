"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { reviewApi } from "@/apiRequests/review";
import { FreelancerReviewsSkeleton } from "@/components/reviews/review-skeleton";
import { Star } from "@/components/icons";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";

export function FreelancerReviews({ userId }: { userId: number }) {
  const t = useTranslations("freelancerSheet.reviews");
  const format = useFormatter();
  const query = useInfiniteQuery({
    queryKey: ["freelancer-reviews", userId],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      (await reviewApi.freelancerReviews(userId, pageParam)).data,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
    staleTime: 30_000,
  });
  const summary = query.data?.pages[0];
  const reviews = Array.from(
    new Map(
      query.data?.pages
        .flatMap((page) => page.reviews)
        .map((review) => [review.id, review]),
    ).values(),
  );

  return (
    <section
      className="space-y-5"
      aria-label={t("title")}
      aria-busy={query.isFetching}
    >
      {query.isPending ? (
        <FreelancerReviewsSkeleton label={t("loading")} />
      ) : null}
      {summary && summary.total > 0 && summary.avgRating !== null ? (
        <div className="flex items-center gap-3 border-b border-border pb-5">
          <Star
            className="size-6 fill-amber-400 text-amber-400"
            aria-hidden="true"
          />
          <span className="text-3xl font-semibold tabular-nums">
            {format.number(summary.avgRating, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            <span className="text-sm text-muted-foreground"> / 5</span>
          </span>
          <span className="text-sm text-muted-foreground">
            {t("count", { count: summary.total })}
          </span>
        </div>
      ) : null}
      {summary?.total === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : null}
      {reviews.map((review) => {
        const name = review.reviewer?.displayName || t("client");
        return (
          <article
            key={review.id}
            className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#121416]"
          >
            <div className="flex items-start gap-3">
              <Avatar className="size-9 rounded-none">
                <AvatarImage
                  src={review.reviewer?.avatarUrl || undefined}
                  alt={name}
                />
                <AvatarFallback className="rounded-none">{name.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">{name}</p>
                <time
                  dateTime={new Date(review.createdAt).toISOString()}
                  className="font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]"
                >
                  {format.dateTime(new Date(review.createdAt), {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </time>
              </div>
              <span
                className="flex shrink-0 items-center gap-1 font-mono text-sm text-[#090a0c] dark:text-[#f0f2f5]"
                aria-label={t("rating", { rating: review.overallRating })}
              >
                <Star
                  className="size-4 fill-amber-400 text-amber-400"
                  aria-hidden="true"
                />
                {format.number(review.overallRating)} / 5
              </span>
            </div>
            {review.comment ? (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
                {review.comment}
              </p>
            ) : null}
            {review.response ? (
              <div className="rounded-none border-l-2 border-[#0069d3] bg-[#f4f5f7] p-3 dark:border-[#388efa] dark:bg-[#1a1d21]">
                <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">{t("response")}</p>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
                  {review.response.responseText}
                </p>
              </div>
            ) : null}
          </article>
        );
      })}
      {query.isError ? (
        <div role="alert" className="space-y-3 text-center">
          <p className="text-sm text-destructive">{t("loadFailed")}</p>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() =>
              void (query.isFetchNextPageError
                ? query.fetchNextPage()
                : query.refetch())
            }
          >
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {query.hasNextPage && !query.isFetchNextPageError ? (
        <Button
          variant="outline"
          className="w-full"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? t("loading") : t("more")}
        </Button>
      ) : null}
    </section>
  );
}
