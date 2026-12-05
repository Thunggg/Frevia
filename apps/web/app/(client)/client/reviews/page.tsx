import authServerRequest from "@/apiRequests/auth.server";
import "@/app/components/home-landing.css";
import { ReviewManager } from "@/app/(freelancer)/freelancer/profile/review-manager";
import { ReviewManagerSkeleton } from "@/components/reviews/review-skeleton";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export async function generateMetadata() {
  const t = await getTranslations("sidebar");
  return { title: `${t("navReviews")} | Frevia` };
}

export default async function ClientReviewsPage() {
  const user = await authServerRequest.getMe();
  if (!user) redirect("/login?redirect=/client/reviews");
  const t = await getTranslations("sidebar");
  const tReview = await getTranslations("reviewManager");

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <header className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <h1 className="display-head text-2xl font-semibold tracking-tight text-[var(--lp-fg)] sm:text-3xl">
            {t("navReviews")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--lp-fg-sub)]">
            {tReview("completedHint")}
          </p>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <Suspense fallback={<ReviewManagerSkeleton />}>
          <ReviewManager userId={user.id} />
        </Suspense>
      </div>
    </div>
  );
}
