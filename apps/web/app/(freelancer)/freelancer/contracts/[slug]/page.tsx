import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import authServerRequest from "@/apiRequests/auth.server";
import contractServerRequest from "@/apiRequests/contract.server";
import { ContractDetail } from "@/app/(client)/client/contracts/[slug]/_components/contract-detail";
import { getBrowserSocketUrl } from "@/configs/validate-env";
import "@/app/components/home-landing.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const t = await getTranslations("pageMeta");

  return {
    title: t("contractDetailFreelancerTitle", { contractId: slug }),
    description: t("contractDetailDescription"),
  };
}

export default async function FreelancerContractDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!slug) notFound();

  // Try fetching by slug first, fallback to numeric ID if applicable
  const decodedSlug = decodeURIComponent(slug).trim();
  let contract = await contractServerRequest.getContractBySlug(decodedSlug);
  if (!contract) {
    const clean = decodedSlug.replace(/^#/, "").trim();
    const stripped = clean.replace(/^(CON|CTR|contract)-/i, "");
    const parsedId = Number(stripped) || Number(clean);
    if (Number.isInteger(parsedId) && parsedId > 0) {
      contract = await contractServerRequest.getContractDetail(parsedId);
    }
  }

  if (!contract) notFound();

  const sharedFiles = await contractServerRequest.getSharedFiles(contract.id);
  const cookieStore = await cookies();
  const token = cookieStore.get("accessToken")?.value ?? null;
  const user = await authServerRequest.getMe();

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <ContractDetail
          initialContract={contract}
          initialSharedFiles={sharedFiles}
          basePath="/freelancer"
          currentUserId={user?.id ?? null}
          accessToken={token}
          socketUrl={getBrowserSocketUrl()}
        />
      </div>
    </div>
  );
}
