"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Clock,
  FileText,
  Loader2,
  Paperclip,
  Scale,
  ShieldAlert,
  Undo2,
  Upload,
  X,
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
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { disputeApiRequest } from "@/apiRequests/dispute";
import { useMe } from "@/hooks/use-auth";
import { validateUploadFile } from "@/lib/file-upload-validation";
import type { DisputeDetailType, DisputeFileType } from "@shared/types";
import {
  DisputeStatusBadge,
  formatResolutionCurrency,
  getDisputeApiErrorMessage,
  useResolutionHelpers,
} from "./resolution-utils";

interface ResolutionDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disputeId?: number | null;
  milestoneId?: number | null;
  initialDispute?: DisputeDetailType | null;
  contractId?: number;
}

/**
 * Clean Fiverr-style Resolution Center detail slide-over for Client & Freelancer.
 */
export function ResolutionDetailSheet({
  open,
  onOpenChange,
  disputeId,
  milestoneId,
  initialDispute,
  contractId,
}: ResolutionDetailSheetProps) {
  const t = useTranslations("resolutionCenter.detailSheet");
  const {
    formatDate,
    formatDateTime,
    getTypeLabel,
    getCountdown,
    translateStoredReason,
  } = useResolutionHelpers();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const currentUserId = me?.id;

  const [showDeclineForm, setShowDeclineForm] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [declineUploadedFiles, setDeclineUploadedFiles] = useState<DisputeFileType[]>([]);
  const [isUploadingDeclineFile, setIsUploadingDeclineFile] = useState(false);
  const declineFileInputRef = useRef<HTMLInputElement>(null);
  const [isBusy, setIsBusy] = useState(false);

  const { data: dispute, isLoading } = useQuery<DisputeDetailType | null>({
    queryKey: milestoneId
      ? ["milestone-dispute", milestoneId]
      : ["dispute-detail", disputeId],
    queryFn: async () => {
      if (disputeId) {
        const res = await disputeApiRequest.getDisputeDetail(disputeId);
        return res.data;
      }
      if (milestoneId) {
        const res = await disputeApiRequest.getByMilestoneId(milestoneId);
        return res.data;
      }
      return initialDispute ?? null;
    },
    initialData: initialDispute ?? undefined,
    enabled: open && (Boolean(disputeId) || Boolean(milestoneId)),
  });

  const invalidateAll = async (target?: DisputeDetailType | null) => {
    const cId = contractId ?? target?.milestone?.contractId;
    const mId = milestoneId ?? target?.milestoneId;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-disputes"] }),
      ...(target?.id
        ? [
            queryClient.invalidateQueries({
              queryKey: ["dispute-detail", target.id],
            }),
          ]
        : []),
      ...(mId
        ? [
            queryClient.invalidateQueries({
              queryKey: ["milestone-dispute", mId],
            }),
          ]
        : []),
      ...(cId
        ? [
            queryClient.invalidateQueries({
              queryKey: ["client-contract-detail", cId],
            }),
            queryClient.invalidateQueries({
              queryKey: ["client-contract-milestones", cId],
            }),
          ]
        : []),
      ...(cId && mId
        ? [
            queryClient.invalidateQueries({
              queryKey: ["milestone-detail", cId, mId],
            }),
          ]
        : []),
      queryClient.invalidateQueries({ queryKey: ["client-transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["freelancer-transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["transactions-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["contracts-list"] }),
    ]);
  };

  const handleAccept = async () => {
    if (!dispute) return;
    setIsBusy(true);
    try {
      const res = await disputeApiRequest.respondToDispute(dispute.id, {
        action: "ACCEPT",
      });
      await invalidateAll(res.data);
      toastSuccess({
        message:
          dispute.resolutionType === "EXTEND_DEADLINE"
            ? t("acceptExtendSuccess")
            : t("acceptSettleSuccess"),
      });
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(error, t("acceptError")),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeclineFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (declineUploadedFiles.length + files.length > 5) {
      toastError({ message: t("maxEvidenceToast") });
      if (declineFileInputRef.current) declineFileInputRef.current.value = "";
      return;
    }
    for (const file of files) {
      const validationError = validateUploadFile(file);
      if (validationError === "size") {
        toastError({ message: t("fileTooLarge") });
        if (declineFileInputRef.current) declineFileInputRef.current.value = "";
        return;
      }
      if (validationError === "type") {
        toastError({ message: t("invalidFileType") });
        if (declineFileInputRef.current) declineFileInputRef.current.value = "";
        return;
      }
    }
    setIsUploadingDeclineFile(true);
    try {
      for (const file of files) {
        const res = await disputeApiRequest.uploadEvidenceFile(file);
        if (res.data) {
          setDeclineUploadedFiles((prev) => [...prev, res.data]);
        }
      }
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(
          error,
          t("evidenceUploadError"),
        ),
      });
    } finally {
      setIsUploadingDeclineFile(false);
      if (declineFileInputRef.current) declineFileInputRef.current.value = "";
    }
  };

  const handleRemoveDeclineFile = (fileId: number) => {
    setDeclineUploadedFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleDecline = async () => {
    if (!dispute) return;
    if (declineReason.trim().length < 5) {
      toastError({
        message: t("declineReasonRequired"),
      });
      return;
    }
    setIsBusy(true);
    try {
      const res = await disputeApiRequest.respondToDispute(dispute.id, {
        action: "DECLINE",
        reason: declineReason.trim(),
        ...(declineUploadedFiles.length > 0 && {
          evidenceFiles: declineUploadedFiles.map((f) => ({ fileId: f.id })),
        }),
      });
      await invalidateAll(res.data);
      setShowDeclineForm(false);
      setDeclineReason("");
      setDeclineUploadedFiles([]);
      toastSuccess({
        message: t("declineSuccess"),
      });
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(error, t("declineError")),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!dispute) return;
    setIsBusy(true);
    try {
      const res = await disputeApiRequest.withdrawDispute(dispute.id);
      await invalidateAll(res.data);
      toastSuccess({
        message: t("withdrawSuccess"),
      });
      onOpenChange(false);
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(error, t("withdrawError")),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleEscalate = async () => {
    if (!dispute) return;
    setIsBusy(true);
    try {
      const res = await disputeApiRequest.escalateDispute(dispute.id);
      await invalidateAll(res.data);
      toastSuccess({
        message: t("escalateSuccess"),
      });
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(error, t("escalateError")),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const isOpener = Boolean(
    dispute && currentUserId && dispute.openedById === currentUserId,
  );
  const isRespondent = Boolean(
    dispute && currentUserId && dispute.respondentId === currentUserId,
  );
  const isWaitingResponse =
    dispute?.status === "OPEN" || dispute?.status === "WAITING_RESPONSE";
  const countdown = getCountdown(dispute?.responseDeadline);
  const canRespond =
    isRespondent && isWaitingResponse && !dispute?.declinedAt;
  const canWithdraw = isOpener && isWaitingResponse;
  const canEscalate =
    (isOpener || isRespondent) &&
    isWaitingResponse &&
    (Boolean(dispute?.declinedAt) || countdown.isExpired);

  const activeStepIndex = !dispute
    ? 0
    : dispute.status === "FINALIZED" || dispute.status === "CANCELLED"
      ? 4
      : dispute.status === "UNDER_REVIEW" ||
          dispute.status === "DECISION_MADE" ||
          dispute.status === "REVIEW_REQUESTED"
        ? 3
        : dispute.declinedAt
          ? 2
          : 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-lg"
      >
        {isLoading || !dispute ? (
          <div className="flex flex-col items-center justify-center gap-2 py-20 text-xs text-[#686c72] dark:text-[#9a9fa5]">
            <Loader2 className="size-5 animate-spin text-[#0069d3] dark:text-[#388efa]" />
            <span className="font-mono">{t("loading")}</span>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Header */}
            <SheetHeader className="space-y-2 border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
              <div className="flex items-start justify-between gap-2 pr-6">
                <div>
                  <SheetTitle className="flex items-center gap-2 text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                    <Scale className="size-4 text-[#0069d3] dark:text-[#388efa]" />
                    {t("title", { id: String(dispute.id).padStart(4, "0") })}
                  </SheetTitle>
                  <SheetDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    {dispute.milestone?.title ||
                      t("milestoneFallback", { id: dispute.milestoneId })}
                  </SheetDescription>
                </div>
                <DisputeStatusBadge
                  status={dispute.status}
                  declinedAt={dispute.declinedAt}
                />
              </div>

              {isWaitingResponse && !dispute.declinedAt && (
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-700 dark:text-amber-300">
                  <Clock className="size-3.5" />
                  <span>{countdown.label}</span>
                </div>
              )}
            </SheetHeader>

            {/* 4-Step Progress Bar */}
            <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px]">
              {[
                { idx: 1, label: t("stepRequest") },
                { idx: 2, label: t("stepResponse") },
                { idx: 3, label: t("stepExpert") },
                { idx: 4, label: t("stepResolved") },
              ].map((s) => (
                <div key={s.idx} className="space-y-1">
                  <div
                    className={`h-1 rounded-none ${
                      activeStepIndex >= s.idx
                        ? "bg-[#090a0c] dark:bg-[#fafafa]"
                        : "bg-[#090a0c]/12 dark:bg-white/12"
                    }`}
                  />
                  <span
                    className={`block truncate ${
                      activeStepIndex >= s.idx
                        ? "font-medium text-[#090a0c] dark:text-[#f0f2f5]"
                        : "text-[#686c72] dark:text-[#9a9fa5]"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Proposed Resolution Summary (Clean, minimal, no heavy card border/bg) */}
            <div className="space-y-2 border-y border-[#090a0c]/12 py-2.5 text-xs dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t("proposedResolution")}
                </span>
                <span className="font-medium text-foreground">
                  {getTypeLabel(dispute.resolutionType)}
                </span>
              </div>

              {dispute.resolutionType === "EXTEND_DEADLINE" &&
                dispute.proposedDueDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {t("newDueDate")}
                    </span>
                    <span className="font-medium text-foreground">
                      {formatDate(dispute.proposedDueDate)}
                    </span>
                  </div>
                )}

              {dispute.resolutionType !== "EXTEND_DEADLINE" && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    {t("proposedSplit")}
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {t("splitValue", {
                      clientAmount: formatResolutionCurrency(
                        dispute.proposedClientAmount ??
                          (dispute.resolutionType === "FULL_RELEASE"
                            ? 0
                            : (dispute.milestone?.amount ?? 0)),
                      ),
                      freelancerAmount: formatResolutionCurrency(
                        dispute.proposedFreelancerAmount ??
                          (dispute.resolutionType === "FULL_RELEASE"
                            ? (dispute.milestone?.amount ?? 0)
                            : 0),
                      ),
                    })}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-[#090a0c]/10 pt-1.5 dark:border-white/10">
                <span className="text-[#686c72] dark:text-[#9a9fa5]">
                  {t("milestoneEscrow")}
                </span>
                <span className="font-mono font-medium tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {formatResolutionCurrency(dispute.milestone?.amount ?? 0)}
                </span>
              </div>
            </div>

            {/* Claim Details */}
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {t("openedBy")}{" "}
                    <strong className="font-medium text-foreground">
                      {isOpener
                        ? t("you")
                        : dispute.openedBy?.email || t("counterparty")}
                    </strong>
                  </span>
                  <span>{formatDateTime(dispute.createdAt)}</span>
                </div>
                <p className="font-medium text-foreground">
                  {translateStoredReason(dispute.reason)}
                </p>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {dispute.description}
                </p>
              </div>

              {/* Evidence Files */}
              {dispute.evidences &&
                dispute.evidences.some((ev) => ev.file?.fileUrl) && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-muted-foreground block">
                      {t("attachedEvidence")}
                    </span>
                    <div className="space-y-1.5">
                      {dispute.evidences
                        .filter((ev) => ev.file?.fileUrl)
                        .map((ev) => {
                          const isByOpener =
                            ev.submittedById === dispute.openedById;
                          const submitterLabel = isByOpener
                            ? isOpener
                              ? t("you")
                              : dispute.openedBy?.email || t("counterparty")
                            : isRespondent
                              ? t("you")
                              : dispute.respondent?.email || t("counterparty");
                          return (
                            <div
                              key={ev.id}
                              className="flex items-center justify-between gap-2 rounded-none border border-[#090a0c]/10 bg-[#f4f5f7]/60 px-2.5 py-1.5 text-xs transition-colors hover:bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]/60 dark:hover:bg-[#1a1d21]"
                            >
                              <a
                                href={ev.file!.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 text-[#090a0c] hover:text-[#0069d3] hover:underline dark:text-[#f0f2f5] dark:hover:text-[#388efa] truncate min-w-0 flex-1"
                              >
                                <FileText className="size-3.5 text-[#686c72] dark:text-[#9a9fa5] shrink-0" />
                                <span className="truncate">
                                  {ev.file?.fileName ||
                                    t("evidenceFallback", { id: ev.id })}
                                </span>
                              </a>
                              <span className="shrink-0 rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-1.5 py-0.5 font-mono text-[10px] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                                {submitterLabel}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

              {/* Decline Reason Box (Clean left-border indicator, no heavy red card) */}
              {dispute.declineReason && (
                <div className="border-l-2 border-rose-500/80 pl-3 py-1 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-rose-600 dark:text-rose-400">
                    <span className="font-mono font-medium flex items-center gap-1.5">
                      <span className="size-1.5 rounded-none bg-rose-500" />
                      {t("proposalDeclined")}
                    </span>
                    {dispute.declinedAt && (
                      <span className="text-[#686c72] dark:text-[#9a9fa5]">{formatDateTime(dispute.declinedAt)}</span>
                    )}
                  </div>
                  <p className="text-[#4b5563] dark:text-[#c7ccd2] leading-relaxed whitespace-pre-wrap">
                    {dispute.declineReason}
                  </p>
                </div>
              )}

              {/* Arbitrator Decision Box (Clean left-border indicator, no heavy emerald card) */}
              {(dispute.status === "DECISION_MADE" ||
                dispute.status === "REVIEW_REQUESTED" ||
                dispute.status === "FINALIZED") &&
                dispute.decisionReason && (
                  <div className="border-l-2 border-emerald-500/80 pl-3 py-1 space-y-1.5 text-xs">
                    <span className="font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <span className="size-1.5 rounded-none bg-emerald-500" />
                      {dispute.status === "FINALIZED"
                        ? t("finalOutcome")
                        : t("expertDecision")}
                    </span>
                    {dispute.freelancerAmount !== null &&
                      dispute.freelancerAmount !== undefined && (
                        <p className="text-xs font-medium text-[#090a0c] dark:text-[#f0f2f5] tabular-nums">
                          {t("decisionAmounts", {
                            clientAmount: formatResolutionCurrency(
                              dispute.clientAmount ?? 0,
                            ),
                            freelancerAmount: formatResolutionCurrency(
                              dispute.freelancerAmount,
                            ),
                          })}
                        </p>
                      )}
                    <p className="text-xs text-[#4b5563] dark:text-[#c7ccd2] leading-relaxed">
                      {dispute.decisionReason}
                    </p>
                  </div>
                )}
            </div>

            {/* Action Panels */}
            {canRespond && (
              <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/40 p-4 dark:border-white/10 dark:bg-[#1a1d21]/40">
                <p className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("respondTitle")}
                </p>
                {!showDeclineForm ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleAccept()}
                      className="h-9 flex-1 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                    >
                      {isBusy ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Check className="mr-1.5 size-3.5" />
                      )}
                      {t("acceptProposal")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setShowDeclineForm(true)}
                      className="h-9 flex-1 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
                    >
                      <X className="mr-1.5 size-3.5" />
                      {t("decline")}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Textarea
                      rows={3}
                      placeholder={t("declinePlaceholder")}
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      className="resize-none rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs dark:border-white/12 dark:bg-[#121416]"
                    />

                    {/* Decline Evidence Upload */}
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                          <Paperclip className="size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                          {t("attachDeclineEvidence")}
                        </span>
                        <div>
                          <input
                            ref={declineFileInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => void handleDeclineFileChange(e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={
                              isBusy ||
                              isUploadingDeclineFile ||
                              declineUploadedFiles.length >= 5
                            }
                            onClick={() =>
                              declineFileInputRef.current?.click()
                            }
                            className="h-7 cursor-pointer gap-1.5 rounded-none border-[#090a0c]/15 px-2.5 text-xs dark:border-white/15"
                          >
                            {isUploadingDeclineFile ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Upload className="size-3" />
                            )}
                            <span>
                              {isUploadingDeclineFile
                                ? t("uploadingFile")
                                : t("chooseFile")}
                            </span>
                          </Button>
                        </div>
                      </div>

                      {declineUploadedFiles.length > 0 && (
                        <div className="space-y-1">
                          {declineUploadedFiles.map((f) => (
                            <div
                              key={f.id}
                              className="flex items-center justify-between gap-2 rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#121416]"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <FileText className="size-3.5 shrink-0 text-[#686c72] dark:text-[#9a9fa5]" />
                                <span className="truncate">{f.fileName}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveDeclineFile(f.id)}
                                className="cursor-pointer text-[#686c72] hover:text-rose-500 dark:text-[#9a9fa5]"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setShowDeclineForm(false)}
                        className="h-8 cursor-pointer rounded-none font-mono text-[11px]"
                      >
                        {t("cancel")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleDecline()}
                        className="h-8 cursor-pointer rounded-none bg-rose-600 font-mono text-[11px] text-white hover:bg-rose-700"
                      >
                        {isBusy && (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        )}
                        {t("confirmDecline")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Escalate & Withdraw Controls */}
            {(canEscalate || canWithdraw) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canEscalate && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => void handleEscalate()}
                    className="h-9 flex-1 cursor-pointer rounded-none border border-[#0069d3] bg-[#0069d3] font-mono text-[11px] text-white hover:bg-[#0055b3] dark:border-[#388efa] dark:bg-[#388efa] dark:text-[#090a0c]"
                  >
                    {isBusy ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <ShieldAlert className="mr-1.5 size-3.5" />
                    )}
                    {t("escalateToExpert")}
                  </Button>
                )}

                {canWithdraw && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => void handleWithdraw()}
                    className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] dark:border-white/15"
                  >
                    <Undo2 className="mr-1.5 size-3.5" />
                    {t("withdrawRequest")}
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        <SheetFooter className="mt-6 flex-row justify-end border-t border-[#090a0c]/12 p-0 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 px-4 font-mono text-[11px] dark:border-white/15"
          >
            {t("close")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
