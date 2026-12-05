import "@/app/components/home-landing.css";
import { ClientPaymentsView } from "./_components/client-payments-view";

export const metadata = {
  title: "Billing & Transactions | Frevia",
  description: "View and manage all your escrow deposits, contract milestones, platform fees, and refunds.",
};

export default function ClientPaymentsPage() {
  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <h1 className="display-head text-2xl font-semibold tracking-tight text-[var(--lp-fg)] sm:text-3xl">
            Billing & Payments
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <ClientPaymentsView />
      </div>
    </div>
  );
}
