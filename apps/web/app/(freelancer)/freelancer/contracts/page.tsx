import { getTranslations } from "next-intl/server";
import contractServerRequest from "@/apiRequests/contract.server";
import { ContractList } from "@/app/(client)/client/contracts/_components/contract-list";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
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
    page: 1,
    limit: 12,
  });
  const t = await getTranslations("contracts");

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <DashboardPageHeader
        title={t("pageTitle")}
        description={t("pageSubtitleFreelancer")}
      />

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <ContractList initialData={initialContracts} basePath="/freelancer" />
      </div>
    </div>
  );
}
