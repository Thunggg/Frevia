"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  FileText,
  Loader2,
  Paperclip,
  Scale,
  Upload,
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
import { Input } from "@repo/ui/components/shadcn/input";
import { Label } from "@repo/ui/components/shadcn/label";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { disputeApiRequest } from "@/apiRequests/dispute";
import { validateUploadFile } from "@/lib/file-upload-validation";
import type {
  DisputeDetailType,
  DisputeFileType,
  DisputeResolutionTypeType,
  MilestoneType,
  SharedFileType,
} from "@shared/types";
import {
  formatResolutionCurrency,
  getDisputeApiErrorMessage,
} from "./resolution-utils";

interface OpenResolutionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: number;
  contractExpiresAt?: string | Date | null;
  milestone: MilestoneType | null;
  sharedFiles?: SharedFileType[];
  onCreated?: (dispute: DisputeDetailType) => void;
  isClient?: boolean;
}

/**
 * Simplified 2-tier Milestone Dispute slide-over sheet from the right.
 * User enters requested split amount + reason + description + optional files.
 * If counterparty accepts, funds are split immediately.
 * If declined or expired, escalates directly to Expert for binding arbitration and settlement.
 */
export function OpenResolutionDialog({
  open,
  onOpenChange,
  contractId,
  milestone,
  sharedFiles = [],
  onCreated,
  isClient,
}: OpenResolutionDialogProps) {
  const t = useTranslations("resolutionCenter.openDialog");
  const queryClient = useQueryClient();

  const [reason, setReason] = useState<string>("");
  const [clientAmount, setClientAmount] = useState<string>("");
  const [freelancerAmount, setFreelancerAmount] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<DisputeFileType[]>([]);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const milestoneAmount = Number(milestone?.amount ?? 0);

  useEffect(() => {
    if (open && milestone) {
      setReason("");
      setDescription("");
      setSelectedFileIds([]);
      setUploadedFiles([]);

      // Default split based on role:
      // Client requesting dispute defaults to full refund request
      // Freelancer requesting dispute defaults to full release request
      if (isClient === false) {
        setFreelancerAmount(milestoneAmount.toString());
        setClientAmount("0");
      } else {
        setClientAmount(milestoneAmount.toString());
        setFreelancerAmount("0");
      }
    }
  }, [open, milestone, milestoneAmount, isClient]);

  if (!milestone) return null;

  const handleClientAmountChange = (raw: string) => {
    if (raw === "") {
      setClientAmount("");
      setFreelancerAmount("");
      return;
    }
    let clean = raw.replace(/[^\d.]/g, "");
    if (/^0\d/.test(clean)) {
      clean = clean.replace(/^0+/, "");
      if (clean === "") clean = "0";
    }
    const parsed = parseFloat(clean);
    if (isNaN(parsed)) {
      setClientAmount(clean);
      return;
    }
    const safe = Math.max(0, Math.min(milestoneAmount, Math.round(parsed * 100) / 100));
    setClientAmount(clean);
    setFreelancerAmount(Number((milestoneAmount - safe).toFixed(2)).toString());
  };

  const handleFreelancerAmountChange = (raw: string) => {
    if (raw === "") {
      setFreelancerAmount("");
      setClientAmount("");
      return;
    }
    let clean = raw.replace(/[^\d.]/g, "");
    if (/^0\d/.test(clean)) {
      clean = clean.replace(/^0+/, "");
      if (clean === "") clean = "0";
    }
    const parsed = parseFloat(clean);
    if (isNaN(parsed)) {
      setFreelancerAmount(clean);
      return;
    }
    const safe = Math.max(0, Math.min(milestoneAmount, Math.round(parsed * 100) / 100));
    setFreelancerAmount(clean);
    setClientAmount(Number((milestoneAmount - safe).toFixed(2)).toString());
  };

  const handleClientBlur = () => {
    if (clientAmount === "") {
      setClientAmount("0");
      setFreelancerAmount(milestoneAmount.toString());
    }
  };

  const handleFreelancerBlur = () => {
    if (freelancerAmount === "") {
      setFreelancerAmount("0");
      setClientAmount(milestoneAmount.toString());
    }
  };

  const handlePresetSplit = (clientPct: number) => {
    const cl = Number(((milestoneAmount * clientPct) / 100).toFixed(2));
    const fl = Number((milestoneAmount - cl).toFixed(2));
    setClientAmount(cl.toString());
    setFreelancerAmount(fl.toString());
  };

  const toggleEvidenceFile = (fileId: number) => {
    setSelectedFileIds((prev) => {
      if (prev.includes(fileId)) {
        return prev.filter((id) => id !== fileId);
      }
      if (prev.length + uploadedFiles.length >= 5) {
        toastError({ message: t("maxEvidenceToast") });
        return prev;
      }
      return [...prev, fileId];
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    if (uploadedFiles.length + selectedFileIds.length + files.length > 5) {
      toastError({ message: t("maxEvidenceToast") });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    for (const file of files) {
      const validationError = validateUploadFile(file);
      if (validationError === "size") {
        toastError({ message: t("fileTooLarge") });
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      if (validationError === "type") {
        toastError({ message: t("invalidFileType") });
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
    }

    setIsUploadingFile(true);
    try {
      for (const file of files) {
        const res = await disputeApiRequest.uploadEvidenceFile(file);
        if (res.data) {
          setUploadedFiles((prev) => [...prev, res.data]);
        }
      }
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(error, t("evidenceUploadError")),
      });
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const clientNum = parseFloat(clientAmount) || 0;
  const freelancerNum = parseFloat(freelancerAmount) || 0;

  const isSplitValid =
    clientAmount !== "" &&
    freelancerAmount !== "" &&
    Math.abs(
      Number((clientNum + freelancerNum).toFixed(2)) -
      Number(milestoneAmount.toFixed(2)),
    ) < 0.01;

  const isFormValid =
    reason.trim().length >= 3 &&
    description.trim().length >= 10 &&
    isSplitValid;

  const handleSubmit = async () => {
    if (!isFormValid) return;
    setIsSubmitting(true);
    try {
      const resolutionType: DisputeResolutionTypeType =
        clientNum === milestoneAmount
          ? "FULL_REFUND"
          : freelancerNum === milestoneAmount
            ? "FULL_RELEASE"
            : "PARTIAL_REFUND";

      const allEvidenceFiles = [
        ...uploadedFiles.map((f) => ({ fileId: f.id })),
        ...selectedFileIds.map((sharedFileId) => ({ sharedFileId })),
      ];

      const payload = {
        milestoneId: milestone.id,
        reason: reason.trim(),
        description: description.trim(),
        resolutionType,
        proposedClientAmount: clientNum,
        proposedFreelancerAmount: freelancerNum,
        ...(allEvidenceFiles.length > 0 && {
          evidenceFiles: allEvidenceFiles,
        }),
      };

      const res = await disputeApiRequest.createDispute(payload);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["client-contract-detail", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-contract-milestones", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-detail", contractId, milestone.id],
        }),
        queryClient.invalidateQueries({ queryKey: ["my-disputes"] }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-dispute", milestone.id],
        }),
      ]);

      toastSuccess({
        message: t("submitSuccess"),
      });
      onOpenChange(false);
      if (res.data && onCreated) {
        onCreated(res.data);
      }
    } catch (error) {
      toastError({
        message: getDisputeApiErrorMessage(error, t("submitError")),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-xl"
      >
        <div className="space-y-5">
          <SheetHeader className="space-y-1 border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Scale className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <SheetTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("title")}
              </SheetTitle>
            </div>
            <SheetDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("subtitle", {
                title: milestone.title,
                amount: formatResolutionCurrency(milestoneAmount),
              })}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-5 py-1">
            {/* SECTION 1: Số tiền mong muốn phân chia (Clean, minimal border & no heavy bg) */}
            <div className="space-y-3 border-b border-[#090a0c]/12 pb-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("escrowSplitProposal")}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {t("totalAmount", {
                    amount: formatResolutionCurrency(milestoneAmount),
                  })}
                </span>
              </div>

              {/* Split Amount Inputs */}
              <div className="grid grid-cols-2 gap-3 pt-0.5">
                <div className="space-y-1.5">
                  <Label htmlFor="clientSplitInput" className="text-xs font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("refundToClient")}
                  </Label>
                  <Input
                    id="clientSplitInput"
                    type="text"
                    inputMode="decimal"
                    value={clientAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleClientAmountChange(e.target.value)}
                    onBlur={handleClientBlur}
                    placeholder="0.00"
                    className="h-8 rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs font-medium tabular-nums dark:border-white/12 dark:bg-[#1a1d21]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="freelancerSplitInput" className="text-xs font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("payToFreelancer")}
                  </Label>
                  <Input
                    id="freelancerSplitInput"
                    type="text"
                    inputMode="decimal"
                    value={freelancerAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleFreelancerAmountChange(e.target.value)}
                    onBlur={handleFreelancerBlur}
                    placeholder="0.00"
                    className="h-8 rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs font-medium tabular-nums dark:border-white/12 dark:bg-[#1a1d21]"
                  />
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="mr-1 font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("quickSplitPresets")}
                </span>
                <button
                  type="button"
                  onClick={() => handlePresetSplit(100)}
                  className={`cursor-pointer rounded-none border px-2.5 py-0.5 font-mono text-[10px] transition-colors ${clientNum === milestoneAmount
                    ? "border-[#090a0c] bg-[#090a0c] font-medium text-[#fafafa] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                    : "border-[#090a0c]/15 text-[#686c72] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21]"
                    }`}
                >
                  {t("presetRefundClient")}
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetSplit(50)}
                  className={`cursor-pointer rounded-none border px-2.5 py-0.5 font-mono text-[10px] transition-colors ${clientNum === Number((milestoneAmount / 2).toFixed(2))
                    ? "border-[#090a0c] bg-[#090a0c] font-medium text-[#fafafa] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                    : "border-[#090a0c]/15 text-[#686c72] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21]"
                    }`}
                >
                  {t("presetFiftyFifty")}
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetSplit(0)}
                  className={`cursor-pointer rounded-none border px-2.5 py-0.5 font-mono text-[10px] transition-colors ${freelancerNum === milestoneAmount
                    ? "border-[#090a0c] bg-[#090a0c] font-medium text-[#fafafa] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                    : "border-[#090a0c]/15 text-[#686c72] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21]"
                    }`}
                >
                  {t("presetPayFreelancer")}
                </button>
              </div>

              {!isSplitValid && (
                <p className="text-[11px] text-rose-600">
                  {t("splitInvalid", {
                    amount: formatResolutionCurrency(milestoneAmount),
                  })}
                </p>
              )}
            </div>

            {/* SECTION 2: Lý do tranh chấp */}
            <div className="space-y-2">
              <Label htmlFor="disputeReasonInput" className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("summaryReason")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="disputeReasonInput"
                type="text"
                placeholder={t("reasonPlaceholder")}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs dark:border-white/12 dark:bg-[#1a1d21]"
              />
            </div>

            {/* SECTION 3: Mô tả chi tiết */}
            <div className="space-y-1.5">
              <Label htmlFor="resolutionDescription" className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("explainLabel")} <span className="text-rose-500">*</span>
              </Label>
              <Textarea
                id="resolutionDescription"
                rows={4}
                placeholder={t("explainPlaceholder")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="resize-none rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs dark:border-white/12 dark:bg-[#1a1d21]"
              />
              <p className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                {t("charactersMin", { count: description.trim().length })}
              </p>
            </div>

            {/* SECTION 4: Tệp bằng chứng (Bảng riêng & Bất biến không thể sửa/xóa) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5 text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  <Paperclip className="size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                  {t("attachEvidence", {
                    count: uploadedFiles.length + selectedFileIds.length,
                  })}
                </Label>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleFileChange(e)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      isUploadingFile ||
                      uploadedFiles.length + selectedFileIds.length >= 5
                    }
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 cursor-pointer gap-1 rounded-none border-[#090a0c]/15 px-2.5 text-[11px] dark:border-white/15"
                  >
                    {isUploadingFile ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Upload className="size-3" />
                    )}
                    {t("evidenceUploadBtn")}
                  </Button>
                </div>
              </div>

              {/* Uploaded Files list */}
              {uploadedFiles.length > 0 && (
                <div className="space-y-1.5">
                  {uploadedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#1a1d21]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="size-3.5 text-[#0069d3] dark:text-[#388efa] shrink-0" />
                        <span className="truncate font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                          {file.fileName || t("fileFallback", { id: file.id })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Shared files checkbox if available */}
              {sharedFiles.length > 0 && (
                <div className="pt-1">
                  <span className="mb-1 block text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("evidenceSelectShared")}
                  </span>
                  <div className="max-h-24 divide-y divide-[#090a0c]/10 overflow-y-auto rounded-none border border-[#090a0c]/12 dark:divide-white/10 dark:border-white/10">
                    {sharedFiles.map((file) => {
                      const checked = selectedFileIds.includes(file.id);
                      return (
                        <label
                          key={file.id}
                          className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-xs hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEvidenceFile(file.id)}
                            className="rounded-none border-[#090a0c]/30 dark:border-white/25"
                          />
                          <span className="truncate text-[#090a0c] dark:text-[#f0f2f5]">
                            {file.fileName || t("fileFallback", { id: file.id })}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-[10px] italic text-[#686c72] dark:text-[#9a9fa5]">
                {t("evidenceLockedNotice")}
              </p>
            </div>

            {/* Notice: Quy trình 2 bước rõ ràng (Clean minimal text, no loud blue card) */}
            <div className="space-y-1 border-l-2 border-[#090a0c]/20 py-1 pl-3 text-xs text-[#686c72] dark:border-white/20 dark:text-[#9a9fa5]">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                <Scale className="size-3.5 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
                <span>{t("twoTierNoticeTitle")}</span>
              </div>
              <ul className="list-inside list-disc space-y-0.5 text-[11px] text-[#4b5563] dark:text-[#c7ccd2]">
                <li>{t("twoTierStep1")}</li>
                <li>{t("twoTierStep2")}</li>
              </ul>
            </div>
          </div>
        </div>

        <SheetFooter className="mt-4 flex-row items-center justify-between gap-2 border-t border-[#090a0c]/12 p-0 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 cursor-pointer rounded-none font-mono text-[11px]"
          >
            {t("cancel")}
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={!isFormValid || isSubmitting}
            onClick={() => void handleSubmit()}
            className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            {isSubmitting ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <AlertCircle className="mr-1.5 size-3.5" />
            )}
            {t("submitRequest")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
