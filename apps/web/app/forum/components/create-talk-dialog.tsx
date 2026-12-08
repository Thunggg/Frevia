"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { Loader2, Plus } from "@/components/icons";
import {
  AiModerationInlineError,
  AiModerationScanBox,
  AiModerationScanningBanner,
} from "./ai-moderation-scan-box";
import { toast } from "@repo/ui/components/shadcn/sonner";
import { useCreatePost } from "@/hooks/use-forum";
import { useActionPermission } from "@/hooks/use-action-permission";
import dynamic from "next/dynamic";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { buildSlugId } from "@/lib/slug-utils";
import type { ForumCategoryListResponseType } from "@shared/types";

const RichTextEditor = dynamic(
  () =>
    import("@/components/rich-text-editor").then((mod) => mod.RichTextEditor),
  {
    ssr: false,
    loading: () => <Skeleton className="h-48 w-full rounded-md" />,
  },
);

type CreateTalkDialogProps = {
  categories: ForumCategoryListResponseType;
  currentUserId: number | null;
};

export function CreateTalkDialog({
  categories,
  currentUserId,
}: CreateTalkDialogProps) {
  const router = useRouter();
  const t = useTranslations("forum");
  const createPost = useCreatePost();
  const { can } = useActionPermission();
  const canCreatePost = can("POST", "/api/forums/posts");

  const [open, setOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(
    categories[0]?.id ?? 1,
  );
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [moderationError, setModerationError] = useState<string | null>(null);

  const isSubmitting = createPost.isPending;

  const handleSubmit = useCallback(() => {
    if (!title.trim() || !content.trim() || isSubmitting) return;
    setModerationError(null);

    createPost.mutate(
      {
        categoryId: selectedCategoryId,
        title: title.trim(),
        content: content.trim(),
      },
      {
        onSuccess: (result) => {
          const msg = (result as { moderationMessage?: string | null })
            ?.moderationMessage;
          if (result?.moderationStatus === "REJECTED") {
            setModerationError(msg || t("rejectedModeration"));
            return;
          }
          if (result?.moderationStatus === "PENDING") {
            setOpen(false);
            setTitle("");
            setContent("");
            setModerationError(null);
            toast.info(msg || t("pendingModeration"));
            return;
          }
          if (result?.moderationStatus === "APPROVED") {
            setOpen(false);
            setTitle("");
            setContent("");
            setModerationError(null);
            toast.success(msg || t("approvedModeration"));
            const foundCategory = categories.find(
              (c) => c.id === selectedCategoryId,
            );
            if (result?.id && result?.slug && foundCategory) {
              router.push(
                `/forum/${buildSlugId(foundCategory.slug, foundCategory.id)}/${buildSlugId(result.slug, result.id)}`,
              );
            }
            return;
          }
        },
        onError: (error) => {
          setModerationError(
            error instanceof Error ? error.message : t("genericError"),
          );
        },
      },
    );
  }, [
    selectedCategoryId,
    title,
    content,
    isSubmitting,
    createPost,
    categories,
    router,
    t,
  ]);

  if (!currentUserId) {
    return (
      <Button
        asChild
        className="h-10 rounded-none bg-[#0069D3] px-5 text-xs font-medium text-white shadow-none transition-colors hover:bg-[#0056b3] sm:text-sm"
      >
        <Link href="/login?redirect=/forum" className="inline-flex items-center gap-2">
          <Plus className="size-4 shrink-0" />
          <span>{t("newTalk")}</span>
        </Link>
      </Button>
    );
  }

  if (!canCreatePost) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-10 gap-2 rounded-none bg-[#0069D3] px-5 text-xs font-medium text-white shadow-none transition-colors hover:bg-[#0056b3] sm:text-sm">
          <Plus className="size-4 shrink-0" />
          <span>{t("newTalk")}</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("createNewTalkTitle")}</DialogTitle>
          <DialogDescription className="text-[#4b5563] dark:text-[#c7ccd2]">
            {t("createNewTalkDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Category selection */}
          <div className="space-y-2">
            <Label htmlFor="category-select" className="font-mono text-xs uppercase tracking-[0.06em]">
              {t("discussionCategory")}
            </Label>
            <select
              id="category-select"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(Number(e.target.value))}
              className="w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-3 py-2 text-sm text-[#090a0c] focus:border-[#0069d3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <AiModerationScanBox
            scanning={isSubmitting}
            scanningLabel={t("aiModerationScanningBtn")}
          >
            <div className="space-y-4">
              {/* Title */}
              <div className="space-y-2">
                <Label htmlFor="post-title" className="font-mono text-xs uppercase tracking-[0.06em]">
                  {t("postTitle")}
                </Label>
                <Input
                  id="post-title"
                  placeholder={t("postTitlePlaceholder")}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (moderationError) setModerationError(null);
                  }}
                  maxLength={200}
                  disabled={isSubmitting}
                  className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#1a1d21]"
                />
              </div>

              {/* Content */}
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-[0.06em]">
                  {t("postContent")}
                </Label>
                <RichTextEditor
                  value={content}
                  onChange={(val) => {
                    setContent(val);
                    if (moderationError) setModerationError(null);
                  }}
                  placeholder={t("postContentPlaceholder")}
                  minHeight="180px"
                  disabled={isSubmitting}
                />
              </div>
            </div>
          </AiModerationScanBox>
        </div>

        <AiModerationScanningBanner
          scanning={isSubmitting}
          title={t("aiModerationScanningTitle")}
          description={t("aiModerationScanningDesc")}
        />
        <AiModerationInlineError message={moderationError} />

        <DialogFooter className="gap-2 sm:gap-2">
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
                <Loader2 className="mr-2 size-4 animate-spin" />
                {t("aiModerationScanningBtn")}
              </>
            ) : (
              t("createPost")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
