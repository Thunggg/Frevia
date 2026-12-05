import { getTranslations } from "next-intl/server";
import "@/app/components/home-landing.css";
import { ResolutionCenterView } from "@/app/(client)/_components/disputes/resolution-center-view";

export async function generateMetadata() {
  const t = await getTranslations("resolutionCenter.meta");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function ClientDisputesPage() {
  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <ResolutionCenterView basePath="/client" />
      </div>
    </div>
  );
}
