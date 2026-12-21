import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";

import authServerRequest from "@/apiRequests/auth.server";
import jobServerRequest from "@/apiRequests/job.server";
import { ArrowLeft } from "@/components/icons";
import { hasActionPermission } from "@/lib/admin-access";
import { Button } from "@repo/ui/components/shadcn/button";

import { ProposalList } from "./_components/proposal-list";

export default async function ClientJobProposalsPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const parsedJobId = Number(jobId);
  if (!Number.isInteger(parsedJobId) || parsedJobId <= 0) notFound();

  const user = await authServerRequest.getMe();
  const canViewProposals =
    hasActionPermission(user, "GET", "/api/jobs/:jobId/proposals") ||
    hasActionPermission(user, "GET", "/api/proposals/jobs/:jobId/submitted");

  if (!canViewProposals) {
    const t = await getTranslations("clientProposals");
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
                <Link href={`/client/jobs/${jobId}`}>
                  <ArrowLeft className="mr-2 size-4" />
                  {t("backToJob")}
                </Link>
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const job = await jobServerRequest.getClientJobDetail(jobId);
  if (!job) notFound();

  return (
    <ProposalList
      jobId={parsedJobId}
      jobTitle={job.title}
      hiringType={job.hiringType}
      positionsRequired={job.positionsRequired}
      positionsFilled={job.positionsFilled}
      jobStatus={job.status}
    />
  );
}
