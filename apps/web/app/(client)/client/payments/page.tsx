import { getTranslations } from "next-intl/server";
import "@/app/components/home-landing.css";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { ClientPaymentsView } from "./_components/client-payments-view";

export const metadata = {
  title: "Billing & Transactions | Frevia",
  description: "View and manage all your escrow deposits, contract milestones, platform fees, and refunds.",
};

export default async function ClientPaymentsPage() {
  const tSidebar = await getTranslations("sidebar");

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <DashboardPageHeader title={tSidebar("navBillingPayments")} />

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <ClientPaymentsView />
      </div>
    </div>
  );
}
