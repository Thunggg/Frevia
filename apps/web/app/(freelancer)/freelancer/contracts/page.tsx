import { getTranslations } from "next-intl/server";
import contractServerRequest from "@/apiRequests/contract.server";
import { ContractList } from "@/app/(client)/client/contracts/_components/contract-list";
import "@/app/components/home-landing.css";

export async function generateMetadata() {
  const t = await getTranslations("contracts");

  return {
    title: t("metaTitleFreelancer"),
    description: t("metaDescription"),
  };
}

export default async function FreelancerContractsPage() {
  const initialContracts = await contractServerRequest.getContracts({
    limit: 50,
  });
  const t = await getTranslations("contracts");

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-6 sm:px-8 lg:px-10">
          <h1 className="display-head text-2xl sm:text-3xl">
            {t("pageTitle")}
          </h1>
          <p className="mt-1.5 text-xs font-normal text-[var(--lp-fg-sub)] sm:text-sm">
            {t("pageSubtitleFreelancer")}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <ContractList initialData={initialContracts} basePath="/freelancer" />
      </div>
    </div>
  );
}
