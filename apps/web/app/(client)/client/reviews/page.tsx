import authServerRequest from "@/apiRequests/auth.server";
import "@/app/components/home-landing.css";
import { ReviewManager } from "@/app/(freelancer)/freelancer/profile/review-manager";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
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
      <DashboardPageHeader
        title={t("navReviews")}
        description={tReview("completedHint")}
      />
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <Suspense fallback={<ReviewManagerSkeleton />}>
          <ReviewManager userId={user.id} />
        </Suspense>
      </div>
    </div>
  );
}
