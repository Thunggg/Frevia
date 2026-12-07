import authServerRequest from "@/apiRequests/auth.server";
import contractServerRequest from "@/apiRequests/contract.server";
import { MilestonesPageContent } from "@/app/(client)/client/contracts/[slug]/milestones/_components";
import { getBrowserSocketUrl } from "@/configs/validate-env";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import "@/app/components/home-landing.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const t = await getTranslations("milestoneWorkspace.meta");

  return {
    title: t("listTitle", { slug }),
    description: t("listFreelancerDescription"),
  };
}

export default async function FreelancerContractMilestonesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!slug) notFound();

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

  const cookieStore = await cookies();
  const token = cookieStore.get("accessToken")?.value ?? null;
  const user = await authServerRequest.getMe();

  const sharedFiles = await contractServerRequest.getSharedFiles(contract.id);

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
        <MilestonesPageContent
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
