"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { useBackendMessage } from "@/hooks/use-backend-message";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/shadcn/dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { Label } from "@repo/ui/components/shadcn/label";
import { Loader2, Flag, CheckCircle2 } from "@/components/icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { forumApiRequest } from "@/apiRequests/forum";
import { useActionPermission } from "@/hooks/use-action-permission";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import type { ApiResponse } from "@shared/types";

function extractData<T>(response: ApiResponse<T>): T {
  if (response.success && "data" in response) {
    return response.data;
  }
  throw new Error("Error.Internal");
}

type ReportDialogProps = {
  postId: number;
  commentId?: number;
  trigger?: React.ReactNode;
};

export function ReportDialog({
  postId,
  commentId,
  trigger,
}: ReportDialogProps) {
  const queryClient = useQueryClient();
  const t = useTranslations("forum");
  const translateMessage = useBackendMessage();
  const { can } = useActionPermission();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  const canCheckReported = commentId
    ? can("GET", "/api/forums/posts/:postId/comments/:commentId/is-reported")
    : can("GET", "/api/forums/posts/:postId/is-reported");

  const canReport = commentId
    ? can("POST", "/api/forums/posts/:postId/comments/:commentId/reports")
    : can("POST", "/api/forums/posts/:postId/reports");

  // Query: kiểm tra đã report chưa (chỉ fetch khi có quyền)
  const { data: reportStatus } = useQuery({
    queryKey: commentId
      ? ["forum", "report", "comment", postId, commentId]
      : ["forum", "report", "post", postId],
    queryFn: () =>
      commentId
        ? forumApiRequest
            .checkCommentReported(postId, commentId)
            .then(extractData)
        : forumApiRequest.checkPostReported(postId).then(extractData),
    select: (data) => data.reported ?? false,
    // Chỉ kiểm tra khi người dùng mở hộp thoại báo cáo để tránh bão N+1 request trên danh sách bình luận
    enabled: open && canCheckReported,
    staleTime: Infinity, // Nếu đã report thì không cần check lại
  });

  const reported = reportStatus ?? false;

  // Mutation: gửi report
  const reportMutation = useMutation({
    mutationFn: () => {
      if (commentId) {
        return forumApiRequest.reportComment(postId, commentId, reason.trim());
      }
      return forumApiRequest.reportPost(postId, reason.trim());
    },
    onSuccess: () => {
      setReason("");
      toastSuccess({ message: t("reportSubmitted") });

      // Cập nhật cache report status
      queryClient.setQueryData(
        commentId
          ? ["forum", "report", "comment", postId, commentId]
          : ["forum", "report", "post", postId],
        { reported: true },
      );

      setTimeout(() => setOpen(false), 1500);
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Error.Internal";
      toastError({ message: translateMessage(message) });
    },
  });

  const handleOpenChange = useCallback((isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setReason("");
    }
  }, []);

  // Nếu đã report và dialog đang đóng → hiển thị badge "Reported"
  if (reported && !open) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-none border border-amber-600/30 bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-300">
        <CheckCircle2 className="size-3.5" />
        {t("reported")}
      </span>
    );
  }

  // Nếu không có quyền report và chưa report -> ẩn nút report
  if (!canReport && !reported) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            variant="ghost"
            size="xs"
            className="cursor-pointer gap-1 rounded-none font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--lp-fg-muted)] hover:!text-amber-600"
          >
            <Flag className="size-3.5" />
            {t("report")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("reportTitle")}</DialogTitle>
          <DialogDescription className="text-[#4b5563] dark:text-[#c7ccd2]">
            {reported ? t("alreadyReported") : t("reportPrompt")}
          </DialogDescription>
        </DialogHeader>

        {reported ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <CheckCircle2 className="size-12 text-amber-500" />
            <p className="text-sm text-[#4b5563] dark:text-[#c7ccd2]">
              {t("alreadyReportedDetail")}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="report-reason" className="font-mono text-xs uppercase tracking-[0.06em]">
              {t("reportReason")}
            </Label>
            <Textarea
              id="report-reason"
              placeholder={t("reportReasonPlaceholder")}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={reportMutation.isPending}
              className="resize-none rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#1a1d21]"
            />
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={reportMutation.isPending}
            className="cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-xs uppercase tracking-[0.06em] dark:border-white/12"
          >
            {reported ? t("close") : t("cancel")}
          </Button>
          {!reported && (
            <Button
              variant="destructive"
              onClick={() => reportMutation.mutate()}
              disabled={!reason.trim() || reportMutation.isPending}
              className="cursor-pointer rounded-none font-mono text-xs uppercase tracking-[0.06em]"
            >
              {reportMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Flag className="size-4" />
              )}
              {t("report")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
