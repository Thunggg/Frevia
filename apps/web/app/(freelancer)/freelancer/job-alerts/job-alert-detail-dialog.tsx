"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Bell, Loader2, Search } from "@/components/icons";

import jobAlertApiRequest from "@/apiRequests/job-alert";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import type { JobAlertType, MatchingJobItemType } from "@shared/types";

type JobAlertDetailDialogProps = {
  alert: JobAlertType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canViewMatchingJobs: boolean;
};

function toSearchJobsHref(alert: JobAlertType) {
  const params = new URLSearchParams();
  if (alert.keywords?.trim()) params.set("q", alert.keywords.trim());
  if (alert.skills?.length) params.set("skill", alert.skills.join(","));
  const query = params.toString();
  return query
    ? `/freelancer/search/jobs?${query}`
    : "/freelancer/search/jobs";
}

export function JobAlertDetailDialog({
  alert,
  open,
  onOpenChange,
  canViewMatchingJobs,
}: JobAlertDetailDialogProps) {
  const t = useTranslations("jobAlerts");
  const format = useFormatter();

  const [matchingJobs, setMatchingJobs] = useState<MatchingJobItemType[]>([]);
  const [isLoadingJobs, setIsLoadingJobs] = useState(false);
  const [jobsError, setJobsError] = useState(false);

  useEffect(() => {
    if (!open || !alert || !canViewMatchingJobs) {
      setMatchingJobs([]);
      setJobsError(false);
      return;
    }

    let isCancelled = false;
    setIsLoadingJobs(true);
    setJobsError(false);

    void jobAlertApiRequest
      .getMatchingJobs(alert.id)
      .then((res) => {
        if (!isCancelled) {
          setMatchingJobs(res.data ?? []);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setJobsError(true);
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingJobs(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [open, alert, canViewMatchingJobs]);

  if (!alert) return null;

  const formatDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const formatBudget = (job: MatchingJobItemType) => {
    const currency = {
      style: "currency" as const,
      currency: "USD",
      maximumFractionDigits: 0,
    };
    if (
      job.budgetMin !== null &&
      job.budgetMin !== undefined &&
      job.budgetMax !== null &&
      job.budgetMax !== undefined &&
      job.budgetMin !== job.budgetMax
    ) {
      return `${format.number(job.budgetMin, currency)} - ${format.number(job.budgetMax, currency)}`;
    }
    if (job.budgetMax !== null && job.budgetMax !== undefined) {
      return format.number(job.budgetMax, currency);
    }
    if (job.budgetMin !== null && job.budgetMin !== undefined) {
      return format.number(job.budgetMin, currency);
    }
    return t("negotiable");
  };

  const title =
    alert.name?.trim() ||
    alert.keywords?.trim() ||
    alert.skills?.join(" • ") ||
    t("title");

  const frequencyLabel =
    alert.frequency === "INSTANT"
      ? t("frequencyInstant")
      : alert.frequency === "WEEKLY"
        ? t("frequencyWeekly")
        : t("frequencyDaily");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-2xl dark:border-white/12 dark:bg-[#121416]">
        <DialogHeader>
          <div className="flex items-start gap-3 pr-6">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]">
              <Bell className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                <span className="font-semibold text-[#0069d3] dark:text-[#388efa]">
                  {t("detailTitle")}
                </span>
                <span>•</span>
                <span
                  className={
                    alert.isActive
                      ? "font-medium text-[#090a0c] dark:text-[#f0f2f5]"
                      : ""
                  }
                >
                  {alert.isActive ? t("statusActive") : t("statusPaused")}
                </span>
              </div>
              <DialogTitle className="mt-0.5 break-words text-lg font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {title}
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("createdAt", { date: formatDate(alert.createdAt) })}
                {" • "}
                {alert.lastSentAt
                  ? t("lastSentAt", { date: formatDate(alert.lastSentAt) })
                  : t("neverSent")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Alert Criteria & Config */}
        <div className="mt-2 grid gap-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 text-xs sm:grid-cols-2 dark:border-white/10 dark:bg-[#1a1d21]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("keywordsLabel")}
            </p>
            <p className="mt-1 font-medium text-[#090a0c] dark:text-[#f0f2f5]">
              {alert.keywords?.trim() || "—"}
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("frequencyLabel")}
            </p>
            <p className="mt-1 font-medium text-[#090a0c] dark:text-[#f0f2f5]">
              {frequencyLabel}
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("skillsLabel")}
            </p>
            {alert.skills?.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {alert.skills.map((skill) => (
                  <Badge
                    key={skill}
                    variant="secondary"
                    className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] font-mono text-[10.5px] font-normal dark:border-white/10 dark:bg-[#121416]"
                  >
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-1 font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                —
              </p>
            )}
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("channelsLabel")}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {alert.channels?.includes("IN_APP") && (
                <Badge
                  variant="outline"
                  className="rounded-none border-[#090a0c]/12 font-mono text-[10.5px] font-normal dark:border-white/12"
                >
                  {t("channelInApp")}
                </Badge>
              )}
              {alert.channels?.includes("EMAIL") && (
                <Badge
                  variant="outline"
                  className="rounded-none border-[#090a0c]/12 font-mono text-[10.5px] font-normal dark:border-white/12"
                >
                  {t("channelEmail")}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Matching Open Jobs from GET /api/job-alerts/:id/matching-jobs */}
        {canViewMatchingJobs && (
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                {t("matchingJobsTitle")}
              </h3>
              {!isLoadingJobs && !jobsError && (
                <span className="font-mono text-xs tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {matchingJobs.length}
                </span>
              )}
            </div>

            {isLoadingJobs ? (
              <div className="flex items-center justify-center rounded-none border border-[#090a0c]/12 py-8 dark:border-white/10">
                <Loader2 className="size-5 animate-spin text-[#0069d3] dark:text-[#388efa]" />
              </div>
            ) : jobsError ? (
              <div className="rounded-none border border-[#e7000b]/30 bg-[#e7000b]/8 px-4 py-3 text-xs text-[#e7000b] dark:border-[#ff6467]/30 dark:bg-[#ff6467]/10 dark:text-[#ff6467]">
                {t("matchingJobsFailed")}
              </div>
            ) : matchingJobs.length === 0 ? (
              <div className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-4 py-6 text-center text-xs text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {t("matchingJobsEmpty")}
              </div>
            ) : (
              <div className="divide-y divide-[#090a0c]/10 overflow-hidden rounded-none border border-[#090a0c]/12 dark:divide-white/10 dark:border-white/10">
                {matchingJobs.map((job) => (
                  <Link
                    key={job.id}
                    href={`/freelancer/jobs/${job.slug}`}
                    onClick={() => onOpenChange(false)}
                    className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#090a0c] group-hover:text-[#0069d3] dark:text-[#f0f2f5] dark:group-hover:text-[#388efa]">
                        {job.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                        {formatBudget(job)} • {formatDate(job.createdAt)}
                      </p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-[#686c72] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0069d3] dark:text-[#9a9fa5] dark:group-hover:text-[#388efa]" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="mt-4 flex flex-col-reverse gap-2 border-t border-[#090a0c]/10 pt-4 sm:flex-row sm:items-center sm:justify-end dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 px-4 text-xs shadow-none dark:border-white/15"
            onClick={() => onOpenChange(false)}
          >
            {t("cancel")}
          </Button>
          <Button
            asChild
            size="sm"
            className="h-9 rounded-none border border-[#090a0c] bg-[#090a0c] px-4 text-xs font-medium text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            <Link
              href={toSearchJobsHref(alert)}
              onClick={() => onOpenChange(false)}
            >
              <Search className="mr-1.5 size-3.5" />
              {t("openInSearch")}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
