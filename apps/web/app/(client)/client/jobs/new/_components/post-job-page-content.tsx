"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import "@/app/components/home-landing.css";

import { PostJobForm } from "@/app/(client)/client/jobs/_components/post-job-form";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Button } from "@repo/ui/components/shadcn/button";

export function PostJobPageContent({
  isIdentityVerified = true,
}: {
  isIdentityVerified?: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("postJob");
  const tSidebar = useTranslations("sidebar");
  const { can, isLoading: isPermissionLoading } = useActionPermission();

  const canCreate = can("POST", "/api/manage-jobs");

  if (!isPermissionLoading && !canCreate) {
    return (
      <div className="frevia-landing flex min-h-dvh flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
        <main className="flex-1">
          <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-10">
            <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-12 text-center text-[var(--lp-fg-muted)]">
              <p className="mb-4 text-base font-semibold text-[var(--lp-fg)]">
                {t("accessDenied")}
              </p>
              <Button
                asChild
                variant="outline"
                className="rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.06em]"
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

  if (!isIdentityVerified) {
    return (
      <div className="frevia-landing flex min-h-dvh flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
        <main className="flex-1">
          <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-10">
            <div className="mx-auto max-w-lg rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-10 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                <ShieldCheck className="size-6" />
              </div>
              <h1 className="mb-2 text-lg font-semibold text-[var(--lp-fg)]">
                {t("kycRequiredTitle")}
              </h1>
              <p className="mb-6 text-sm leading-relaxed text-[var(--lp-fg-muted)]">
                {t("kycRequiredDesc")}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  asChild
                  variant="outline"
                  className="rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.06em]"
                >
                  <Link href="/client/jobs">
                    <ArrowLeft className="mr-2 size-4" />
                    {t("backToJobs")}
                  </Link>
                </Button>
                <Button
                  asChild
                  className="rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                >
                  <Link href="/client/profile?tab=identity">
                    {t("verifyNow")}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="frevia-landing flex min-h-dvh flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <main className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
          <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-8 lg:px-10 lg:py-5">
            <nav className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              <Link
                href="/client/jobs"
                className="transition-colors hover:text-[var(--lp-accent)]"
              >
                {tSidebar("navMyJobs")}
              </Link>
              <span className="text-[var(--lp-ring)]">/</span>
              <span className="font-semibold text-[var(--lp-fg)]">
                {t("breadcrumb")}
              </span>
            </nav>
          </div>
        </section>

        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 sm:p-10">
            <PostJobForm
              mode="page"
              onSaved={() => {
                router.push("/client/jobs");
                router.refresh();
              }}
              onCancel={() => router.push("/client/jobs")}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
