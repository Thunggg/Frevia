"use client";

import { useCallback, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
} from "@/components/icons";
import { ForumLikeHeart } from "@/components/forum-like-heart";
import {
  AiModerationInlineError,
  AiModerationScanBox,
  AiModerationScanningBanner,
} from "@/app/forum/components/ai-moderation-scan-box";
import { toast } from "@repo/ui/components/shadcn/sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/ui/components/shadcn/alert-dialog";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import type { ForumCommentType } from "@shared/types";

import {
  useCreateComment,
  useDeleteComment,
  useForumComments,
  useToggleCommentLike,
  useUpdateComment,
} from "@/hooks/use-forum";

import { useMe } from "@/hooks/use-auth";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ReportDialog } from "./report-dialog";

type CommentSectionProps = {
  postId: number;
  currentUserId: number | null;
};

export function CommentSection({ postId, currentUserId }: CommentSectionProps) {
  const t = useTranslations("forum");
  const { data: me } = useMe();
  const { can } = useActionPermission();
  const canViewComments = can("GET", "/api/forums/posts/:postId/comments");
  const canCreateComment = can("POST", "/api/forums/posts/:postId/comments");
  const { data: commentsData, isLoading } = useForumComments(
    postId,
    1,
    50,
    canViewComments,
  );
  const createComment = useCreateComment();
  const [newComment, setNewComment] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const isCreatingComment = createComment.isPending;

  const getSuspiciousCommentMessage = useCallback(
    (result: unknown) => {
      const lang = (result as { moderationLanguage?: string | null })
        ?.moderationLanguage;
      if (lang === "en") {
        return "Suspected of containing sensitive language. Please edit your comment before posting.";
      }
      if (lang === "vi") {
        return "Nghi ngờ có chứa từ ngữ nhạy cảm. Vui lòng chỉnh sửa bình luận trước khi đăng.";
      }
      if (lang === "mix") {
        return "Nghi ngờ có chứa từ ngữ nhạy cảm. Vui lòng chỉnh sửa bình luận trước khi đăng. / Suspected of containing sensitive language. Please edit your comment before posting.";
      }
      return t("suspiciousCommentModeration");
    },
    [t],
  );

  const handleSubmitComment = useCallback(() => {
    const content = newComment.trim();
    if (!content || !currentUserId || isCreatingComment) return;
    setCommentError(null);

    createComment.mutate(
      {
        postId,
        content,
      },
      {
        onSuccess: (result) => {
          const msg = (result as { moderationMessage?: string | null })
            ?.moderationMessage;
          // Bình luận bị REJECTED hoặc PENDING (nghi ngờ nhạy cảm) -> giữ nội dung trong form, hiện thông báo đỏ
          if (result?.moderationStatus === "REJECTED") {
            setCommentError(msg || t("rejectedModeration"));
            return;
          }
          if (result?.moderationStatus === "PENDING") {
            setCommentError(getSuspiciousCommentMessage(result));
            return;
          }
          setNewComment("");
          setCommentError(null);
          if (result?.moderationStatus === "APPROVED") {
            toast.success(msg || t("approvedModeration"));
          }
        },
        onError: (error) => {
          setCommentError(
            error instanceof Error ? error.message : t("genericError"),
          );
        },
      },
    );
  }, [
    postId,
    newComment,
    currentUserId,
    isCreatingComment,
    createComment,
    getSuspiciousCommentMessage,
    t,
  ]);

  const comments: ForumCommentType[] = commentsData?.comments ?? [];
  const pagination = commentsData?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5 border-b border-[var(--lp-ring)] pb-3">
        <MessageSquare className="size-4 text-[var(--lp-accent)]" />
        <h2 className="text-base font-medium tracking-[-0.015em] text-[var(--lp-fg)]">
          {t("commentsTitle")}
        </h2>
        {pagination ? (
          <span className="rounded-none border border-[var(--lp-accent)]/25 bg-[var(--lp-accent-glow)] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--lp-accent)]">
            {pagination.total}
          </span>
        ) : null}
      </div>

      {currentUserId ? (
        canCreateComment ? (
          <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-4 sm:p-5">
            <div className="flex gap-3">
              <Avatar size="sm" className="mt-0.5 rounded-none border border-[var(--lp-ring)]">
                <AvatarImage
                  src={me?.profile?.avatarUrl ?? undefined}
                  alt={me?.profile?.displayName ?? t("member")}
                  className="rounded-none object-cover"
                />
                <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-[10px]">
                  {me?.profile?.displayName?.charAt(0)?.toUpperCase() ?? "?"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-3">
                <AiModerationScanBox
                  scanning={isCreatingComment}
                  scanningLabel={t("aiModerationScanningBtn")}
                >
                  <textarea
                    placeholder={t("commentPlaceholder")}
                    value={newComment}
                    onChange={(e) => {
                      setNewComment(e.target.value);
                      if (commentError) setCommentError(null);
                    }}
                    rows={3}
                    disabled={isCreatingComment}
                    className="w-full resize-none rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3 py-2.5 text-[13px] text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        handleSubmitComment();
                      }
                    }}
                  />
                </AiModerationScanBox>
                <AiModerationScanningBanner
                  scanning={isCreatingComment}
                  title={t("aiModerationScanningTitle")}
                  description={t("aiModerationScanningDesc")}
                />
                <AiModerationInlineError message={commentError} />
                <div className="flex items-center justify-end gap-3 sm:justify-between">
                  <p className="hidden font-mono text-[11px] text-[var(--lp-fg-muted)] sm:block">
                    {t("pressToSubmit")}{" "}
                    <kbd className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--lp-fg-sub)]">
                      Ctrl+Enter
                    </kbd>{" "}
                    {t("keyToSubmit")}
                  </p>
                  <Button
                    size="sm"
                    onClick={handleSubmitComment}
                    disabled={!newComment.trim() || isCreatingComment}
                    className="h-9 cursor-pointer gap-1.5 rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-4 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-inv-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
                  >
                    {isCreatingComment ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>{t("aiModerationScanningBtn")}</span>
                      </>
                    ) : (
                      <>
                        <Send className="size-3.5" />
                        <span>{t("commentAction")}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : null
      ) : (
        <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-4 py-6 text-center sm:px-6">
          <p className="text-[13px] text-[var(--lp-fg-muted)]">
            <Link
              href="/login"
              className="font-medium text-[var(--lp-accent)] transition-colors hover:underline"
            >
              {t("logIn")}
            </Link>{" "}
            {t("joinDiscussion")}
          </p>
        </div>
      )}

      {canViewComments && isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-4 py-4">
              <div className="size-8 shrink-0 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/4 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
                <div className="h-3 w-full animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
                <div className="h-3 w-3/4 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {canViewComments && !isLoading && comments.length === 0 ? (
        <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-accent)]">
            <MessageSquare className="size-5" strokeWidth={1.5} />
          </div>
          <p className="text-[15px] font-medium text-[var(--lp-fg)]">
            {t("noCommentsYet")}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] text-[var(--lp-fg-muted)]">
            {t("noCommentsDescription")}
          </p>
        </div>
      ) : null}

      {canViewComments && !isLoading && comments.length > 0 ? (
        <div className="space-y-2">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
              <CommentItem
                comment={comment}
                postId={postId}
                currentUserId={currentUserId}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CommentItem({
  comment,
  postId,
  currentUserId,
}: {
  comment: ForumCommentType;
  postId: number;
  currentUserId: number | null;
}) {
  const t = useTranslations("forum");
  const format = useFormatter();
  const { can } = useActionPermission();
  const canLikeComment = can(
    "POST",
    "/api/forums/posts/:postId/comments/:commentId/like",
  );
  const canEditComment = can(
    "PATCH",
    "/api/forums/posts/:postId/comments/:id",
  );
  const canDeleteComment = can(
    "DELETE",
    "/api/forums/posts/:postId/comments/:id",
  );
  const canReportComment = can(
    "POST",
    "/api/forums/posts/:postId/comments/:commentId/reports",
  );
  const { mutate: triggerCommentLike } = useToggleCommentLike(postId, {
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : t("genericError"));
    },
  });
  const updateComment = useUpdateComment();
  const deleteComment = useDeleteComment();

  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [editError, setEditError] = useState<string | null>(null);

  const isAuthor = currentUserId === comment.user.id;
  const liked = comment.likedByMe;
  const likeCount = comment.likeCount;
  const wasEdited =
    new Date(comment.updatedAt).getTime() !==
    new Date(comment.createdAt).getTime();

  const formatDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const handleToggleLike = useCallback(() => {
    if (!currentUserId || comment.id <= 0) return;
    triggerCommentLike(comment.id);
  }, [triggerCommentLike, comment.id, currentUserId]);

  const handleSaveEdit = useCallback(() => {
    if (!editContent.trim() || updateComment.isPending) return;
    setEditError(null);

    updateComment.mutate(
      { postId, commentId: comment.id, content: editContent.trim() },
      {
        onSuccess: (result) => {
          const msg = (result as { moderationMessage?: string | null })
            ?.moderationMessage;
          const lang = (result as { moderationLanguage?: string | null })
            ?.moderationLanguage;
          // Bình luận edit bị REJECTED hoặc PENDING (nghi ngờ nhạy cảm) -> giữ edit mode, hiện lỗi đỏ trực tiếp
          if (result?.moderationStatus === "REJECTED") {
            setEditError(msg || t("rejectedModeration"));
            return;
          }
          if (result?.moderationStatus === "PENDING") {
            if (lang === "en") {
              setEditError(
                "Suspected of containing sensitive language. Please edit your comment before posting.",
              );
            } else if (lang === "vi") {
              setEditError(
                "Nghi ngờ có chứa từ ngữ nhạy cảm. Vui lòng chỉnh sửa bình luận trước khi đăng.",
              );
            } else {
              setEditError(t("suspiciousCommentModeration"));
            }
            return;
          }
          // APPROVED -> thoát edit mode
          setIsEditing(false);
          setEditError(null);
          if (result?.moderationStatus === "APPROVED") {
            toast.success(msg || t("approvedModeration"));
          }
        },
        onError: (error) => {
          setEditError(
            error instanceof Error ? error.message : t("genericError"),
          );
        },
      },
    );
  }, [postId, comment.id, editContent, updateComment, t]);

  const handleDelete = useCallback(() => {
    deleteComment.mutate(
      { postId, commentId: comment.id },
      {
        onError: (error) => {
          toast.error(
            error instanceof Error ? error.message : t("genericError"),
          );
        },
      },
    );
  }, [deleteComment, postId, comment.id, t]);

  return (
    <div className="px-4 py-4 sm:px-5">
      <div className="flex gap-3">
        <Avatar size="sm" className="rounded-none border border-[var(--lp-ring)]">
          <AvatarImage
            src={comment.user?.profile?.avatarUrl ?? undefined}
            alt={comment.user?.profile?.displayName ?? t("userAlt")}
            className="rounded-none object-cover"
          />
          <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-[10px]">
            {comment.user?.profile?.displayName?.charAt(0)?.toUpperCase() ??
              "?"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13px] font-medium text-[var(--lp-fg)]">
              {comment.user?.profile?.displayName ??
                t("userFallback", { id: comment.user.id })}
            </span>
            <span className="text-[var(--lp-fg-dim)]">/</span>
            <span className="font-mono text-[11px] text-[var(--lp-fg-muted)]">
              {formatDate(comment.createdAt)}
            </span>
            {wasEdited ? (
              <>
                <span className="text-[var(--lp-fg-dim)]">/</span>
                <span className="font-mono text-[11px] italic text-[var(--lp-fg-muted)]">
                  {t("edited")}
                </span>
              </>
            ) : null}
          </div>

          {isEditing ? (
            <div className="mt-2 space-y-2.5">
              <AiModerationScanBox
                scanning={updateComment.isPending}
                scanningLabel={t("aiModerationScanningBtn")}
              >
                <textarea
                  value={editContent}
                  onChange={(e) => {
                    setEditContent(e.target.value);
                    if (editError) setEditError(null);
                  }}
                  rows={3}
                  className="w-full resize-none rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3 py-2 text-[13px] text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none"
                  disabled={updateComment.isPending}
                  autoFocus
                />
              </AiModerationScanBox>
              <AiModerationScanningBanner
                scanning={updateComment.isPending}
                title={t("aiModerationScanningTitle")}
                description={t("aiModerationScanningDesc")}
              />
              <AiModerationInlineError message={editError} />
              <div className="flex items-center gap-2">
                <Button
                  size="xs"
                  onClick={handleSaveEdit}
                  disabled={!editContent.trim() || updateComment.isPending}
                  className="cursor-pointer gap-1.5 rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-inv-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
                >
                  {updateComment.isPending ? (
                    <>
                      <Loader2 className="size-3 animate-spin" />
                      <span>{t("aiModerationScanningBtn")}</span>
                    </>
                  ) : (
                    t("save")
                  )}
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  onClick={() => {
                    setIsEditing(false);
                    setEditContent(comment.content);
                    setEditError(null);
                  }}
                  disabled={updateComment.isPending}
                >
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--lp-fg-sub)]">
              {comment.content}
            </p>
          )}

          {comment.id > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-0.5">
              {currentUserId && canLikeComment ? (
                <Button
                  variant="ghost"
                  size="xs"
                  className={
                    liked
                      ? "cursor-pointer gap-1 rounded-none text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20"
                      : "cursor-pointer gap-1 rounded-none text-[var(--lp-fg-muted)] hover:bg-[var(--lp-accent-glow)] hover:text-[var(--lp-accent)]"
                  }
                  onClick={handleToggleLike}
                >
                  <motion.span
                    key={liked ? "liked" : "unliked"}
                    initial={{ scale: 0.5, rotate: -14 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 14 }}
                    className="flex items-center"
                  >
                    <ForumLikeHeart liked={liked} className="size-3.5" />
                  </motion.span>
                  {likeCount > 0 ? (
                    <span className="font-mono text-xs tabular-nums">{likeCount}</span>
                  ) : null}
                  <span className="text-xs">{liked ? t("liked") : t("like")}</span>
                </Button>
              ) : null}

              {isAuthor && !isEditing ? (
                <>
                  {canEditComment ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="cursor-pointer gap-1 rounded-none text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                      onClick={() => setIsEditing(true)}
                    >
                      <Pencil className="size-3.5" />
                      {t("edit")}
                    </Button>
                  ) : null}
                  {canDeleteComment ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="cursor-pointer gap-1 rounded-none text-[var(--lp-fg-muted)] hover:text-red-500"
                        >
                          <Trash2 className="size-3.5" />
                          {t("delete")}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5]">
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {t("deleteCommentTitle")}
                          </AlertDialogTitle>
                          <AlertDialogDescription className="text-[#4b5563] dark:text-[#c7ccd2]">
                            {t("deleteCommentDescription")}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-xs uppercase tracking-[0.06em] dark:border-white/12">
                            {t("cancel")}
                          </AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleDelete}
                            className="rounded-none bg-red-600 font-mono text-xs uppercase tracking-[0.06em] text-white hover:bg-red-700"
                          >
                            {t("delete")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : null}
                </>
              ) : null}

              {!isAuthor && currentUserId && !isEditing && canReportComment ? (
                <ReportDialog postId={postId} commentId={comment.id} />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
