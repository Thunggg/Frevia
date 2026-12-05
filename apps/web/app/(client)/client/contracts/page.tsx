import { getTranslations } from "next-intl/server";
import "@/app/components/home-landing.css";
import contractServerRequest from "@/apiRequests/contract.server";
import { ContractList } from "./_components/contract-list";

export async function generateMetadata() {
  const t = await getTranslations("contracts");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function ClientContractsPage() {
  const initialContracts = await contractServerRequest.getContracts({ limit: 50 });
  const t = await getTranslations("contracts");

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <h1 className="display-head text-2xl font-semibold tracking-tight text-[var(--lp-fg)] sm:text-3xl">
            {t("pageTitle")}
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <ContractList initialData={initialContracts} />
      </div>
    </div>
  );
}
