import { getTranslations } from "next-intl/server";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { BillingPaymentsView } from "@/components/payments/billing-payments-view";
import "@/app/components/home-landing.css";

export const metadata = {
  title: "Billing & Payments | Frevia",
  description:
    "Connect Stripe Express, manage your payment methods, and view your milestone payouts and fee history.",
};

export default async function FreelancerPaymentsPage() {
  const tSidebar = await getTranslations("sidebar");

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <DashboardPageHeader title={tSidebar("navBillingPayments")} />

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <BillingPaymentsView mode="freelancer" />
      </div>
    </div>
  );
}
