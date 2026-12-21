"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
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
import { Input } from "@repo/ui/components/shadcn/input";
import { Label } from "@repo/ui/components/shadcn/label";
import { Loader2, Pencil } from "@/components/icons";
import {
  AiModerationInlineError,
  AiModerationScanBox,
  AiModerationScanningBanner,
} from "@/app/forum/components/ai-moderation-scan-box";
import dynamic from "next/dynamic";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { toast } from "@repo/ui/components/shadcn/sonner";
import { useUpdatePost } from "@/hooks/use-forum";
import { useActionPermission } from "@/hooks/use-action-permission";

const RichTextEditor = dynamic(
  () => import("@/components/rich-text-editor").then((mod) => mod.RichTextEditor),
  {
    ssr: false,
    loading: () => <Skeleton className="h-48 w-full rounded-md" />,
  },
);

type EditPostDialogProps = {
  postId: number;
  initialTitle: string;
  initialContent: string;
  onUpdated?: (title: string, content: string) => void;
};

export function EditPostDialog({
  postId,
  initialTitle,
  initialContent,
  onUpdated,
}: EditPostDialogProps) {
  const t = useTranslations("forum");
  const updatePost = useUpdatePost();
  const { can } = useActionPermission();
  const canEditPost = can("PATCH", "/api/forums/posts/:id");

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [moderationError, setModerationError] = useState<string | null>(null);

  const isSubmitting = updatePost.isPending;

  // Khi mở dialog, reset về giá trị ban đầu
  const handleOpen = useCallback(
    (isOpen: boolean) => {
      setOpen(isOpen);
      if (isOpen) {
        setTitle(initialTitle);
        setContent(initialContent);
        setModerationError(null);
      }
    },
    [initialTitle, initialContent],
  );

  const handleSubmit = useCallback(() => {
    if (!title.trim() || !content.trim() || isSubmitting) return;
    setModerationError(null);

    updatePost.mutate(
      {
        postId,
        title: title.trim(),
        content: content.trim(),
      },
      {
        onSuccess: (result) => {
          const status = (result as { moderationStatus?: string })
            ?.moderationStatus;
          const msg = (result as { moderationMessage?: string | null })
            ?.moderationMessage;
          if (status === "REJECTED") {
            setModerationError(msg || t("rejectedModeration"));
            return;
          }
          setOpen(false);
          if (status === "PENDING") {
            toast.info(msg || t("pendingModeration"));
            return;
          }
          toast.success(msg || t("approvedModeration"));
          onUpdated?.(title.trim(), content.trim());
        },
        onError: (error) => {
          setModerationError(
            error instanceof Error ? error.message : t("genericError"),
          );
        },
      },
    );
  }, [postId, title, content, isSubmitting, updatePost, onUpdated, t]);

  if (!canEditPost) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          className="cursor-pointer gap-1 rounded-none font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
        >
          <Pencil className="size-3.5" />
          {t("edit")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription className="text-[#4b5563] dark:text-[#c7ccd2]">
            {t("editDescription")}
          </DialogDescription>
        </DialogHeader>
        <AiModerationScanBox
          scanning={isSubmitting}
          scanningLabel={t("aiModerationScanningBtn")}
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-post-title" className="font-mono text-xs uppercase tracking-[0.06em]">
                {t("fieldTitle")}
              </Label>
              <Input
                id="edit-post-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (moderationError) setModerationError(null);
                }}
                disabled={isSubmitting}
                className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#1a1d21]"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("fieldContent")}</Label>
              <RichTextEditor
                value={content}
                onChange={(val) => {
                  setContent(val);
                  if (moderationError) setModerationError(null);
                }}
                disabled={isSubmitting}
              />
            </div>
          </div>
        </AiModerationScanBox>
        <AiModerationScanningBanner
          scanning={isSubmitting}
          title={t("aiModerationScanningTitle")}
          description={t("aiModerationScanningDesc")}
        />
        <AiModerationInlineError message={moderationError} />
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isSubmitting}
            className="cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-xs uppercase tracking-[0.06em] dark:border-white/12"
          >
            {t("cancel")}
          </Button>
          <Button
            className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-xs uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            onClick={handleSubmit}
            disabled={!title.trim() || !content.trim() || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t("aiModerationScanningBtn")}</span>
              </>
            ) : (
              <>
                <Pencil className="size-4" />
                <span>{t("saveChanges")}</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
