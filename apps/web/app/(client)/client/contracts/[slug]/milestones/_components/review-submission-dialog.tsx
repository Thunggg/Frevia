"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck,
  FileText,
  Loader2,
  RotateCcw,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { Button } from "@repo/ui/components/shadcn/button";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { contractApiRequest } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { toEndOfDayIso } from "@/lib/format";
import { ApiFail } from "@/lib/http";
import type { GetSubmissionResponseType } from "@shared/types";

interface ReviewSubmissionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: number;
  milestoneId: number;
  milestoneTitle: string;
  milestoneAmount: number;
  submission: GetSubmissionResponseType | null;
  onSuccess?: () => void;
}

export function ReviewSubmissionDialog({
  open,
  onOpenChange,
  contractId,
  milestoneId,
  milestoneTitle,
  milestoneAmount,
  submission,
  onSuccess,
}: ReviewSubmissionDialogProps) {
  const queryClient = useQueryClient();
  const t = useTranslations("milestoneWorkspace.reviewDialog");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { can } = useActionPermission();

  const formatDate = (date: string | Date | null) => {
    if (!date) return t("notAvailable");
    return format.dateTime(new Date(date), {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };
  const [showChangesForm, setShowChangesForm] = useState(false);
  const [changeRequestMessage, setChangeRequestMessage] = useState("");
  const [changeRequestDueDate, setChangeRequestDueDate] = useState("");
  const [isApproving, setIsApproving] = useState(false);
  const [isRequestingChanges, setIsRequestingChanges] = useState(false);

  const canApprove = can("PATCH", "/api/contracts/:contractId/milestones/:milestoneId/submissions/:id/approve");
  const canRequestChanges = can("PATCH", "/api/contracts/:contractId/milestones/:milestoneId/submissions/:id/request-changes");

  if (!submission) return null;

  const freelancerFee = Math.round(milestoneAmount * 0.05 * 100) / 100;
  const freelancerNetPayout =
    Math.round((milestoneAmount - freelancerFee) * 100) / 100;

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      await contractApiRequest.approveSubmission(
        contractId,
        milestoneId,
        submission.id,
      );

      toastSuccess({
        message: t("approvedToast", {
          amount: `$${freelancerNetPayout.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        }),
      });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["client-contract-milestones", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-contract-detail", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["contracts-list"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-detail", contractId, milestoneId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-submissions", contractId, milestoneId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-transactions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["freelancer-transactions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["transactions-summary"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["transactions"],
        }),
      ]);

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("approveFailed"),
      });
    } finally {
      setIsApproving(false);
    }
  };

  const handleRequestChanges = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!changeRequestMessage.trim()) {
      toastError({ message: t("notesRequired") });
      return;
    }

    let formattedDueDate: string | undefined = undefined;
    if (changeRequestDueDate) {
      const iso = toEndOfDayIso(changeRequestDueDate);
      if (new Date(iso) <= new Date()) {
        toastError({ message: t("dueDateFuture") });
        return;
      }
      formattedDueDate = iso;
    }

    setIsRequestingChanges(true);
    try {
      await contractApiRequest.requestChanges(
        contractId,
        milestoneId,
        submission.id,
        {
          changeRequestMessage: changeRequestMessage.trim(),
          changeRequestDueDate: formattedDueDate,
        },
      );
      toastSuccess({ message: t("changesRequested") });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["client-contract-milestones", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-contract-detail", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-detail", contractId, milestoneId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-submissions", contractId, milestoneId],
        }),
      ]);

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("requestFailed"),
      });
    } finally {
      setIsRequestingChanges(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-lg md:max-w-xl"
      >
        <div>
          <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2 text-[#0069D3] dark:text-[#388efa]">
              <div className="flex size-9 items-center justify-center rounded-none bg-[#0069D3]/10 dark:bg-[#388efa]/10">
                <FileCheck className="size-5" />
              </div>
              <SheetTitle className="text-lg font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("title")}
              </SheetTitle>
            </div>
            <SheetDescription className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("milestoneSummary", {
                title: milestoneTitle,
                amount: `$${milestoneAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
              })}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-5 space-y-5 text-xs text-[#090a0c] dark:text-[#f0f2f5]">
            {/* Submission Time Info */}
            <div className="flex items-center gap-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3 font-mono text-[11px] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
              <Calendar className="size-4 shrink-0 text-[#0069D3] dark:text-[#388efa]" />
              <span>
                {t("submittedOn", { date: formatDate(submission.submittedAt) })}
              </span>
            </div>

            {/* Freelancer Notes */}
            <div className="space-y-1.5">
              <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                {t("notesHeading")}
              </h4>
              <div className="whitespace-pre-wrap rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/50 p-4 leading-relaxed dark:border-white/10 dark:bg-[#1a1d21]/50">
                {submission.message || t("noNotes")}
              </div>
            </div>

            {/* Links */}
            {submission.links && submission.links.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                  {t("linksHeading")}
                </h4>
                <div className="space-y-2">
                  {submission.links.map((link, idx) => (
                    <a
                      key={idx}
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3 text-xs text-[#0069D3] hover:underline dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#388efa]"
                    >
                      <span className="max-w-[380px] truncate">{link}</span>
                      <ExternalLink className="ml-2 size-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Files */}
            {submission.files && submission.files.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                  {t("filesHeading")}
                </h4>
                <div className="space-y-2">
                  {submission.files.map((item) => (
                    <div
                      key={item.fileId}
                      className="flex items-center justify-between rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3 text-xs dark:border-white/10 dark:bg-[#1a1d21]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <FileText className="size-4 shrink-0 text-[#686c72] dark:text-[#9a9fa5]" />
                        <span className="truncate font-medium">
                          {item.file?.fileName ||
                            t("fileFallback", { id: item.fileId })}
                        </span>
                      </div>
                      {item.file?.fileUrl && (
                        <a
                          href={item.file.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 inline-flex shrink-0 items-center gap-1 p-1 text-[#0069D3] hover:underline dark:text-[#388efa]"
                          title={t("downloadTitle")}
                        >
                          <Download className="size-3.5" />
                          <span>{t("download")}</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Changes Request Form */}
            {showChangesForm && (
              <form onSubmit={handleRequestChanges} className="space-y-3 border-t border-[#090a0c]/12 pt-3 dark:border-white/10">
                <div>
                  <label className="block font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("changesLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={changeRequestMessage}
                    onChange={(e) => setChangeRequestMessage(e.target.value)}
                    placeholder={t("changesPlaceholder")}
                    className="mt-1.5 w-full resize-none rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-3 text-xs leading-relaxed text-[#090a0c] placeholder:text-[#686c72]/60 focus:border-[#0069D3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("dueDateLabel")}
                  </label>
                  <input
                    type="date"
                    min={new Date(Date.now() + 86400000).toISOString().split("T")[0]}
                    value={changeRequestDueDate}
                    onChange={(e) => setChangeRequestDueDate(e.target.value)}
                    className="mt-1.5 w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-2.5 font-mono text-xs text-[#090a0c] focus:border-[#0069D3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowChangesForm(false)}
                    className="cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
                  >
                    {t("back")}
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isRequestingChanges}
                    className="cursor-pointer rounded-none bg-amber-600 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-amber-700"
                  >
                    {isRequestingChanges ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="mr-1.5 size-3.5" />
                    )}
                    {t("submitRevision")}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>

        {!showChangesForm && (
          <div className="mt-6 space-y-4">
            <div className="space-y-1.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3.5 text-xs dark:border-white/10 dark:bg-[#1a1d21]">
              <div className="flex items-center justify-between">
                <span className="text-[#686c72] dark:text-[#9a9fa5]">
                  {t("grossMilestone")}
                </span>
                <span className="font-mono font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  ${milestoneAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#686c72] dark:text-[#9a9fa5]">
                  {t("freelancerFee")}
                </span>
                <span className="font-mono text-[#686c72] dark:text-[#9a9fa5]">
                  -${freelancerFee.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#090a0c]/12 pt-1.5 font-bold dark:border-white/10">
                <span>{t("netRelease")}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  ${freelancerNetPayout.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <SheetFooter className="flex flex-col items-center justify-end gap-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10 sm:flex-row">
              {canRequestChanges && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowChangesForm(true)}
                  className="w-full cursor-pointer rounded-none border-amber-500/40 font-mono text-[11px] uppercase tracking-[0.06em] text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/30 sm:w-auto"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  {t("requestChanges")}
                </Button>
              )}

              {canApprove && (
                <Button
                  type="button"
                  disabled={isApproving}
                  onClick={() => void handleApprove()}
                  className="w-full cursor-pointer rounded-none bg-emerald-600 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-emerald-700 sm:w-auto"
                >
                  {isApproving ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                  )}
                  {t("approveRelease", {
                    amount: `$${freelancerNetPayout.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                  })}
                </Button>
              )}
            </SheetFooter>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

