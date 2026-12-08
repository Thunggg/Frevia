"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Link2,
  Loader2,
  Lock,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { contractApiRequest, extractContractData } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { validateUploadFile } from "@/lib/file-upload-validation";
import { getApiErrorMessage } from "@/lib/http";
import {
  getEffectiveContractDeadlineMs,
  type MilestoneFileType,
  type MilestoneType,
} from "@shared/types";

interface SubmitMilestoneDialogProps {
  contractId: number;
  milestone: MilestoneType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  contractExpiresAt?: string | Date | null;
}

export function SubmitMilestoneDialog({
  contractId,
  milestone,
  open,
  onOpenChange,
  onSuccess,
  contractExpiresAt,
}: SubmitMilestoneDialogProps) {
  const queryClient = useQueryClient();
  const t = useTranslations("milestoneWorkspace.submitDialog");
  const tCommon = useTranslations("common");
  const { can } = useActionPermission();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canUploadFile = can("POST", "/api/contracts/:contractId/milestones/:milestoneId/files");
  const canDeleteFile = can("DELETE", "/api/contracts/:contractId/milestones/:milestoneId/files/:fileId");
  const canSubmit = can("POST", "/api/contracts/:contractId/milestones/:milestoneId/submissions");

  const [message, setMessage] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [milestoneFiles, setMilestoneFiles] = useState<MilestoneFileType[]>([]);
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileToRemove, setFileToRemove] = useState<MilestoneFileType | null>(null);
  const [isRemovingFile, setIsRemovingFile] = useState(false);

  const isContractExpired = Boolean(
    contractExpiresAt &&
      getEffectiveContractDeadlineMs(contractExpiresAt) < Date.now(),
  );

  useEffect(() => {
    if (open && milestone) {
      let cancelled = false;
      setIsLoadingFiles(true);
      contractApiRequest
        .getMilestoneFiles(contractId, milestone.id)
        .then((res) => {
          if (cancelled) return;
          const files = (extractContractData(res) || []) as MilestoneFileType[];
          setMilestoneFiles(files);
          setSelectedFileIds(files.map((f) => f.id));
        })
        .catch(() => { })
        .finally(() => {
          if (!cancelled) setIsLoadingFiles(false);
        });

      return () => {
        cancelled = true;
      };
    }
  }, [open, contractId, milestone]);

  if (!milestone) return null;

  const isResubmission = milestone.status === "CHANGES_REQUESTED";

  const normalizeUrl = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      if (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        (parsed.hostname.includes(".") || parsed.hostname === "localhost")
      ) {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  };

  const handleAddLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) return;

    const normalized = normalizeUrl(trimmed);
    if (!normalized) {
      toastError({ message: t("invalidUrl") });
      return;
    }

    if (!links.includes(normalized)) {
      setLinks([...links, normalized]);
    }
    setLinkInput("");
  };

  const handleRemoveLink = (index: number) => {
    setLinks(links.filter((_, i) => i !== index));
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file) return;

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

    setIsUploadingFile(true);
    try {
      const res = await contractApiRequest.uploadMilestoneFile(
        contractId,
        milestone.id,
        file,
      );
      const data = extractContractData(res) as MilestoneFileType;
      setMilestoneFiles((prev) => [...prev, data]);
      setSelectedFileIds((prev) => [...prev, data.id]);
      toastSuccess({ message: t("uploaded", { name: file.name }) });
    } catch (error) {
      toastError({
        message: getApiErrorMessage(error, t("uploadFailed")),
      });
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleConfirmRemoveFile = async () => {
    if (!fileToRemove || !milestone) return;
    if (fileToRemove.isSubmitted) {
      toastError({ message: t("submittedCannotDelete") });
      setFileToRemove(null);
      return;
    }
    setIsRemovingFile(true);
    try {
      await contractApiRequest.deleteMilestoneFile(
        contractId,
        milestone.id,
        fileToRemove.id,
      );
      setMilestoneFiles((prev) => prev.filter((f) => f.id !== fileToRemove.id));
      setSelectedFileIds((prev) => prev.filter((id) => id !== fileToRemove.id));
      toastSuccess({ message: t("removedFile") });
      setFileToRemove(null);
    } catch (error) {
      toastError({
        message: getApiErrorMessage(error, t("removeFileFailed")),
      });
    } finally {
      setIsRemovingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isContractExpired) {
      toastError({
        message: t("contractExpiredWarning"),
      });
      return;
    }

    const finalLinks = [...links];
    if (linkInput.trim()) {
      const normalizedPending = normalizeUrl(linkInput);
      if (!normalizedPending) {
        toastError({
          message: t("invalidUrl"),
        });
        return;
      }
      if (!finalLinks.includes(normalizedPending)) {
        finalLinks.push(normalizedPending);
      }
    }

    if (
      !message.trim() &&
      finalLinks.length === 0 &&
      selectedFileIds.length === 0
    ) {
      toastError({
        message: t("missingContent"),
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await contractApiRequest.submitMilestone(contractId, milestone.id, {
        message: message.trim() || undefined,
        links: finalLinks,
        fileIds: selectedFileIds,
      });

      toastSuccess({
        message: isResubmission ? t("resubmitted") : t("submitted"),
      });

      setMessage("");
      setLinkInput("");
      setLinks([]);

      await queryClient.invalidateQueries({
        queryKey: ["client-contract-detail", contractId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["client-contract-milestones", contractId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["milestone-detail", contractId, milestone.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["milestone-submissions", contractId, milestone.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["milestone-files", contractId, milestone.id],
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      toastError({
        message: getApiErrorMessage(error, t("submitFailed")),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-md"
      >
        <div>
          <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2.5 text-[#0069D3] dark:text-[#388efa]">
              <div className="flex size-9 items-center justify-center rounded-none bg-[#0069D3]/10 dark:bg-[#388efa]/10">
                <Upload className="size-4" />
              </div>
              <div>
                <SheetTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {isResubmission ? t("titleResubmit") : t("titleSubmit")}
                </SheetTitle>
                <SheetDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {t("milestoneSummary", {
                    title: milestone.title,
                    amount: `$${Number(milestone.amount).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}`,
                  })}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {isContractExpired && (
            <div className="mt-4 rounded-none border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              {t("contractExpiredWarning")}
            </div>
          )}

          <form id="submit-milestone-form" onSubmit={handleSubmit} className="space-y-4 pt-4">
            {/* Notes / Message */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("notesLabel")}
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t("notesPlaceholder")}
                className="w-full resize-none rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-3 text-xs leading-relaxed text-[#090a0c] placeholder:text-[#686c72]/70 focus:border-[#0069D3] focus:outline-hidden dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]/70 dark:focus:border-[#388efa]"
              />
            </div>

            {/* External Links */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("linksLabel")}
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2 className="absolute top-2.5 left-2.5 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="https://github.com/..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    className="w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] py-1.5 pr-3 pl-8 text-xs text-[#090a0c] placeholder:text-[#686c72]/70 focus:border-[#0069D3] focus:outline-hidden dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]/70 dark:focus:border-[#388efa]"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddLink}
                  className="h-8 shrink-0 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent px-2.5 font-mono text-[11px] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
                >
                  <Plus className="mr-1 size-3" />
                  {t("addLink")}
                </Button>
              </div>

              {links.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {links.map((link, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3 py-1.5 text-xs text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                    >
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-[280px] truncate text-[#0069D3] hover:underline dark:text-[#388efa]"
                      >
                        {link}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveLink(idx)}
                        className="cursor-pointer p-0.5 text-[#686c72] hover:text-rose-500 dark:text-[#9a9fa5]"
                        title={t("removeLink")}
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Attached Files */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("filesLabel")}
                </label>
                {canUploadFile && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileSelect}
                      className="hidden"
                      disabled={isContractExpired || isUploadingFile}
                    />

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUploadingFile || isContractExpired}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-7 cursor-pointer items-center gap-1.5 rounded-none border-dashed border-[#090a0c]/20 bg-transparent px-2 text-xs hover:bg-[#f4f5f7] dark:border-white/20 dark:hover:bg-[#1a1d21]"
                    >
                      {isUploadingFile ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Upload className="size-3" />
                      )}
                      <span>{t("uploadDeliverableFile")}</span>
                    </Button>
                  </>
                )}
              </div>

              {isLoadingFiles ? (
                <div className="flex items-center justify-center gap-1.5 py-3 text-center text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Loading files...</span>
                </div>
              ) : milestoneFiles.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("selectFilesHint")}
                  </p>
                  {milestoneFiles.map((f) => {
                    const isSelected = selectedFileIds.includes(f.id);
                    const isSubmitted = Boolean(f.isSubmitted);
                    return (
                      <div
                        key={f.id}
                        className={`flex items-center justify-between rounded-none border px-3 py-2 text-xs transition-colors ${isSelected
                          ? "border-[#0069D3]/40 bg-[#0069d3]/5 dark:border-[#388efa]/40 dark:bg-[#388efa]/10"
                          : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"
                          }`}
                      >
                        <label className="flex max-w-[270px] cursor-pointer items-center gap-2.5 truncate">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedFileIds((prev) => [...prev, f.id]);
                              } else {
                                setSelectedFileIds((prev) =>
                                  prev.filter((id) => id !== f.id),
                                );
                              }
                            }}
                            className="size-3.5 cursor-pointer rounded-none border-[#090a0c]/30 text-[#0069D3] focus:ring-0"
                          />
                          <FileText className="size-3.5 shrink-0 text-[#686c72] dark:text-[#9a9fa5]" />
                          <span className="truncate font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                            {f.fileName}
                          </span>
                        </label>

                        <div className="ml-2 flex shrink-0 items-center gap-1.5">
                          {isSubmitted ? (
                            <span className="inline-flex items-center gap-1 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                              <Lock className="size-2.5" />
                              {t("submittedBadge")}
                            </span>
                          ) : canDeleteFile ? (
                            <button
                              type="button"
                              onClick={() => setFileToRemove(f)}
                              className="cursor-pointer p-0.5 text-[#686c72] hover:text-rose-500 dark:text-[#9a9fa5]"
                              title={t("removeFile")}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-1 text-xs italic text-[#686c72] dark:text-[#9a9fa5]">
                  {t("noUploadedFiles")}
                </p>
              )}
            </div>
          </form>
        </div>

        <SheetFooter className="flex items-center justify-end gap-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting || isUploadingFile}
            className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
          >
            {tCommon("cancel")}
          </Button>
          {canSubmit && (
            <Button
              type="submit"
              form="submit-milestone-form"
              size="sm"
              disabled={isSubmitting || isUploadingFile || isContractExpired}
              className="h-8 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-semibold text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              {isSubmitting ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Send className="mr-1.5 size-3.5" />
              )}
              {isResubmission ? t("resubmitAction") : t("submitAction")}
            </Button>
          )}
        </SheetFooter>

        {/* Confirm Remove Attachment Dialog */}
        <AlertDialog
          open={Boolean(fileToRemove)}
          onOpenChange={(open) => {
            if (!open && !isRemovingFile) {
              setFileToRemove(null);
            }
          }}
        >
          <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
            <div className="flex flex-col gap-3">
              <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("removeFileTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {t("removeFileHint", {
                  name: fileToRemove?.fileName ?? "",
                })}
              </AlertDialogDescription>
              <div className="mt-2 flex flex-col gap-2">
                <Button
                  variant="destructive"
                  disabled={isRemovingFile}
                  onClick={() => void handleConfirmRemoveFile()}
                  className="w-full cursor-pointer rounded-none bg-rose-600 font-mono text-[11px] font-semibold text-white hover:bg-rose-700"
                >
                  {isRemovingFile ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="mr-1.5 size-3.5" />
                  )}
                  {t("confirmRemove")}
                </Button>
                <AlertDialogCancel
                  disabled={isRemovingFile}
                  className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] dark:border-white/15"
                >
                  {tCommon("cancel")}
                </AlertDialogCancel>
              </div>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}
