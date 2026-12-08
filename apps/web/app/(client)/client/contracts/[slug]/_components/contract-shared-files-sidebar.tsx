"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  File,
  Image as ImageIcon,
  Paperclip,
  Download,
  Trash2,
  UploadCloud,
  Loader2,
} from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { contractApiRequest } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { validateUploadFile } from "@/lib/file-upload-validation";
import { getApiErrorMessage } from "@/lib/http";
import {
  getEffectiveContractDeadlineMs,
  type SharedFileType,
} from "@shared/types";

interface ContractSharedFilesSidebarProps {
  contractId: number;
  sharedFiles: SharedFileType[];
  currentUserId?: number | null;
  contractStatus?: string;
  contractExpiresAt?: string | Date | null;
}

const ONE_HOUR_MS = 60 * 60 * 1000;

export function ContractSharedFilesSidebar({
  contractId,
  sharedFiles = [],
  currentUserId,
  contractStatus,
  contractExpiresAt,
}: ContractSharedFilesSidebarProps) {
  const queryClient = useQueryClient();
  const format = useFormatter();
  const t = useTranslations("contractWorkspace.sharedFilesSidebar");
  const tCommon = useTranslations("common");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { can } = useActionPermission();
  const canViewSharedFiles = can("GET", "/api/contracts/:contractId/files");
  const canUploadSharedFile = can("POST", "/api/contracts/:contractId/files");
  const canDeleteSharedFile = can("DELETE", "/api/contracts/:contractId/files/:fileId");

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const isContractExpired = Boolean(
    contractExpiresAt &&
      getEffectiveContractDeadlineMs(contractExpiresAt) < nowMs,
  );

  const isUploadAllowedStatus =
    contractStatus === "ACTIVE" ||
    contractStatus === "PENDING_SIGN" ||
    contractStatus === "AWAITING_PAYMENT";

  const canUpload =
    canUploadSharedFile && isUploadAllowedStatus && !isContractExpired;

  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [fileToDelete, setFileToDelete] = useState<{ id: number; fileName: string } | null>(null);

  const formatDate = (date: string | Date | null | undefined): string => {
    if (!date) return "—";
    const d = new Date(date);
    return format.dateTime(d, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const getFileIcon = (fileName?: string | null) => {
    if (!fileName) return <File className="size-4 text-zinc-500 shrink-0" />;
    const ext = fileName.split(".").pop()?.toLowerCase();
    if (ext === "pdf") {
      return <FileText className="size-4 text-rose-500 shrink-0" />;
    }
    if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext || "")) {
      return <ImageIcon className="size-4 text-blue-500 shrink-0" />;
    }
    return <File className="size-4 text-zinc-500 shrink-0" />;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canUploadSharedFile) return;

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

    setIsUploading(true);
    try {
      await contractApiRequest.uploadSharedFile(contractId, file);
      await queryClient.invalidateQueries({
        queryKey: ["contract-shared-files", contractId],
      });
      toastSuccess({ message: t("uploaded", { name: file.name }) });
    } catch (error) {
      toastError({
        message: getApiErrorMessage(error, t("uploadFailed")),
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDeleteFile = async (fileId: number, fileName: string) => {
    if (!canDeleteSharedFile) return;
    setDeletingId(fileId);
    try {
      await contractApiRequest.deleteSharedFile(contractId, fileId);
      await queryClient.invalidateQueries({
        queryKey: ["contract-shared-files", contractId],
      });
      toastSuccess({ message: t("deleted", { name: fileName }) });
      setFileToDelete(null);
    } catch (error) {
      toastError({
        message: getApiErrorMessage(error, t("deleteFailed")),
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (!canViewSharedFiles) {
    return null;
  }

  return (
    <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 font-sans dark:border-white/10 dark:bg-[#121416]">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Paperclip className="size-4 text-[#0069D3] dark:text-[#388efa]" />
          <h3 className="font-mono text-xs font-bold text-[#090a0c] dark:text-[#f0f2f5]">
            {t("title")}
          </h3>
          <span className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
            {sharedFiles.length}
          </span>
        </div>

        {canUpload && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileChange}
            />
            <Button
              size="sm"
              variant="ghost"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="h-7 cursor-pointer rounded-none px-2.5 font-mono text-[11px] font-medium text-[#0069D3] hover:bg-[#0069D3]/10 dark:text-[#388efa]"
            >
              {isUploading ? (
                <Loader2 className="mr-1.5 size-3 animate-spin" />
              ) : (
                <UploadCloud className="mr-1.5 size-3.5" />
              )}
              {t("upload")}
            </Button>
          </div>
        )}
      </div>

      {/* ── Files List ── */}
      {sharedFiles.length > 0 ? (
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {sharedFiles.map((file) => {
            const fileName = file.fileName || t("attachmentFallback");
            const fileUrl = file.fileUrl || "#";
            const isContractPdf =
              Boolean(fileName) &&
              fileName.toLowerCase().startsWith("contract-") &&
              fileName.toLowerCase().endsWith(".pdf");

            return (
              <div
                key={file.id}
                className="group flex items-center justify-between gap-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/50 p-2.5 text-xs transition-colors hover:border-[#090a0c]/25 dark:border-white/10 dark:bg-[#1a1d21]/50 dark:hover:border-white/25"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {getFileIcon(fileName)}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate font-medium text-[#090a0c] hover:text-[#0069D3] hover:underline dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
                        title={fileName}
                      >
                        {fileName}
                      </a>
                      {isContractPdf && (
                        <span className="shrink-0 inline-flex items-center rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 px-1.5 py-0.5 font-mono text-[9px] font-medium text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/10 dark:text-[#388efa]">
                          Signed Contract
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground block mt-0.5">
                      {formatDate(file.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    title={t("downloadTooltip")}
                    className="flex size-7 items-center justify-center rounded-none text-[#686c72] transition-colors hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21] dark:hover:text-[#f0f2f5]"
                  >
                    <Download className="size-3.5" />
                  </a>

                  {/* Delete button (uploader only, within 1 hour, on active/modifiable contract) */}
                  {canDeleteSharedFile &&
                    !isContractPdf &&
                    isUploadAllowedStatus &&
                    !isContractExpired &&
                    currentUserId != null &&
                    file.uploaderId === currentUserId &&
                    nowMs - new Date(file.createdAt).getTime() <= ONE_HOUR_MS && (
                      <button
                        onClick={() => setFileToDelete({ id: file.id, fileName })}
                        disabled={deletingId === file.id}
                        title={t("deleteTooltip")}
                        className="flex size-7 cursor-pointer items-center justify-center rounded-none text-[#686c72] transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-[#9a9fa5] dark:hover:bg-rose-950/40"
                      >
                        {deletingId === file.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </button>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-none border border-dashed border-[#090a0c]/15 p-6 text-center dark:border-white/15">
          <Paperclip className="mx-auto mb-2 size-6 text-[#686c72]/60 dark:text-[#9a9fa5]/60" />
          <p className="text-xs font-medium text-[#4b5563] dark:text-[#c7ccd2]">
            {t("emptyTitle")}
          </p>
          <p className="mt-1 text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
            {t("emptyHint")}
          </p>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={fileToDelete !== null}
        onOpenChange={(open) => !open && !deletingId && setFileToDelete(null)}
      >
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <div className="px-1">
              <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("deleteTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {t("deleteHint", {
                  name: fileToDelete?.fileName || t("attachmentFallback"),
                })}
              </AlertDialogDescription>
            </div>

            <div className="mt-2 flex flex-col gap-2">
              <Button
                variant="destructive"
                disabled={deletingId !== null}
                onClick={() => {
                  if (fileToDelete) {
                    void handleDeleteFile(fileToDelete.id, fileToDelete.fileName);
                  }
                }}
                className="w-full cursor-pointer rounded-none bg-rose-600 font-mono text-[11px] font-semibold text-white hover:bg-rose-700"
              >
                {deletingId !== null ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="mr-1.5 size-3.5" />
                )}
                {t("confirmDelete")}
              </Button>
              <AlertDialogCancel
                disabled={deletingId !== null}
                className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] dark:border-white/15"
              >
                {tCommon("cancel")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
