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

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("createNewTalkTitle")}</DialogTitle>
          <DialogDescription>
            {t("createNewTalkDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Category selection */}
          <div className="space-y-2">
            <Label htmlFor="category-select">{t("discussionCategory")}</Label>
            <select
              id="category-select"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(Number(e.target.value))}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#0069D3]"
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
                <Label htmlFor="post-title">{t("postTitle")}</Label>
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
                />
              </div>

              {/* Content */}
              <div className="space-y-2">
                <Label>{t("postContent")}</Label>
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

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isSubmitting}
          >
            {t("cancel")}
          </Button>
          <Button
            className="bg-[#0069D3] hover:bg-blue-600 text-white"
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
