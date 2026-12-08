import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import authServerRequest from "@/apiRequests/auth.server";
import proposalServerRequest from "@/apiRequests/proposal.server";
import { ArrowLeft } from "@/components/icons";
import { hasActionPermission } from "@/lib/admin-access";
import { Button } from "@repo/ui/components/shadcn/button";
import { ProposalDetailContent } from "./proposal-detail-content";

export async function generateMetadata() {
  const t = await getTranslations("pageMeta");

  return {
    title: t("proposalDetailTitle"),
    description: t("proposalDetailDescription"),
  };
}

export default async function FreelancerProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const proposalId = Number(id);
  if (!Number.isInteger(proposalId) || proposalId <= 0) notFound();

  const user = await authServerRequest.getMe();
  const canViewDetail = hasActionPermission(user, "GET", "/api/proposals/:id");

  if (!canViewDetail) {
    const t = await getTranslations("proposalDetail");
    return (
      <div className="flex min-h-dvh flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
        <main className="flex-1">
          <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-10">
            <div className="rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] p-12 text-center text-[#686c72] dark:border-white/12 dark:bg-[#121416] dark:text-[#9a9fa5]">
              <p className="mb-4 text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("accessDenied")}
              </p>
              <Button
                asChild
                variant="outline"
                className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              >
                <Link href="/freelancer/proposals">
                  <ArrowLeft className="mr-2 size-4" />
                  {t("backToList")}
                </Link>
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const proposal = await proposalServerRequest.getProposalDetail(proposalId);
  if (!proposal) notFound();

  return (
    <ProposalDetailContent
      proposal={proposal}
      embedded={true}
      basePath="/freelancer/proposals"
    />
  );
}
