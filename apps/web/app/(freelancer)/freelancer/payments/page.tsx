import { BillingPaymentsView } from "@/components/payments/billing-payments-view";
import "@/app/components/home-landing.css";

export const metadata = {
  title: "Billing & Payments | Frevia",
  description:
    "Connect Stripe Express, manage your payment methods, and view your milestone payouts and fee history.",
};

export default function FreelancerPaymentsPage() {
  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <h1 className="display-head text-2xl sm:text-3xl">
            Billing &amp; Payments
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <BillingPaymentsView mode="freelancer" />
      </div>
    </div>
  );
}
