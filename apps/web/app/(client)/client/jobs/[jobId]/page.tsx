import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";

import authServerRequest from "@/apiRequests/auth.server";
import jobServerRequest from "@/apiRequests/job.server";
import { hasActionPermission } from "@/lib/admin-access";
import { Button } from "@repo/ui/components/shadcn/button";

import { JobDetail } from "./_components/job-detail";

export default async function ClientJobDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const user = await authServerRequest.getMe();
  const canViewDetail = hasActionPermission(user, "GET", "/api/manage-jobs/:id");

  if (!canViewDetail) {
    const t = await getTranslations("jobDetailClient");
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
                <Link href="/client/jobs">
                  <ArrowLeft className="mr-2 size-4" />
                  {t("backToJobs")}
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

  return <JobDetail job={job} />;
}
