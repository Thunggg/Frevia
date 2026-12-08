import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import contractServerRequest from "@/apiRequests/contract.server";
import authServerRequest from "@/apiRequests/auth.server";
import { MilestoneDetailContent } from "@/app/(client)/client/contracts/[slug]/milestones/[milestoneId]/_components";
import { getBrowserSocketUrl } from "@/configs/validate-env";
import "@/app/components/home-landing.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; milestoneId: string }>;
}) {
  const { slug, milestoneId } = await params;
  const t = await getTranslations("milestoneWorkspace.meta");

  return {
    title: t("detailTitle", { milestoneId, slug }),
    description: t("detailFreelancerDescription"),
  };
}

export default async function FreelancerMilestoneDetailPage({
  params,
}: {
  params: Promise<{ slug: string; milestoneId: string }>;
}) {
  const { slug, milestoneId } = await params;
  if (!slug || !milestoneId) notFound();

  const parsedMilestoneId = Number(milestoneId);
  if (!Number.isInteger(parsedMilestoneId) || parsedMilestoneId <= 0) {
    notFound();
  }

  const decodedSlug = decodeURIComponent(slug).trim();
  let contract = await contractServerRequest.getContractBySlug(decodedSlug);
  if (!contract) {
    const clean = decodedSlug.replace(/^#/, "").trim();
    const stripped = clean.replace(/^(CON|CTR|contract)-/i, "");
    const parsedContractId = Number(stripped) || Number(clean);
    if (Number.isInteger(parsedContractId) && parsedContractId > 0) {
      contract = await contractServerRequest.getContractDetail(parsedContractId);
    }
  }

  if (!contract) notFound();

  const milestone = await contractServerRequest.getMilestoneDetail(
    contract.id,
    parsedMilestoneId,
  );
  if (!milestone) notFound();

  const [submissions, files] = await Promise.all([
    contractServerRequest.getSubmissions(contract.id, parsedMilestoneId),
    contractServerRequest.getMilestoneFiles(contract.id, parsedMilestoneId),
  ]);

  const cookieStore = await cookies();
  const token = cookieStore.get("accessToken")?.value ?? null;
  const user = await authServerRequest.getMe();

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <MilestoneDetailContent
          initialContract={contract}
          initialMilestone={milestone}
          initialSubmissions={submissions || []}
          initialFiles={files || []}
          basePath="/freelancer"
          currentUserId={user?.id ?? null}
          accessToken={token}
          socketUrl={getBrowserSocketUrl()}
        />
      </div>
    </div>
  );
}

