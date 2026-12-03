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
      <div className="flex items-center gap-2.5">
        <MessageSquare className="size-4 text-[#0069D3]/70" />
        <h2 className="text-base font-semibold tracking-tight text-foreground/80">
          {t("commentsTitle")}
        </h2>
        {pagination ? (
          <span className="rounded-full bg-[#0069D3]/8 px-2 py-0.5 text-[11px] font-medium text-[#0069D3]/70">
            {pagination.total}
          </span>
        ) : null}
      </div>

      {currentUserId ? (
        canCreateComment ? (
          <div className="rounded-xl border border-border/40 bg-background p-4 sm:p-5">
            <div className="flex gap-3">
              <Avatar size="sm" className="mt-0.5">
                <AvatarImage
                  src={me?.profile?.avatarUrl ?? undefined}
                  alt={me?.profile?.displayName ?? t("member")}
                />
                <AvatarFallback className="text-[10px]">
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
                    className="w-full resize-none rounded-lg border border-border/60 bg-white/60 px-3 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/50 focus:border-[#0069D3]/50 focus:outline-none focus:ring-1 focus:ring-[#0069D3]/20 dark:bg-white/[0.03]"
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
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-muted-foreground/40">
                    {t("pressToSubmit")}{" "}
                    <kbd className="rounded border border-border/60 bg-[#0069D3]/5/50 px-1 py-0.5 text-[10px] font-medium">
                      Ctrl+Enter
                    </kbd>{" "}
                    {t("keyToSubmit")}
                  </p>
                  <Button
                    size="sm"
                    onClick={handleSubmitComment}
                    disabled={!newComment.trim() || isCreatingComment}
                    className="h-8 gap-1.5 bg-[#0069D3] text-[13px] text-white hover:bg-blue-600 dark:hover:bg-blue-500"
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
        <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center sm:px-6">
          <p className="text-[13px] text-muted-foreground/60">
            <Link
              href="/login"
              className="font-medium text-[#0069D3] transition-colors hover:text-[#0069D3]/90"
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
            <div key={i} className="flex gap-3 rounded-xl border border-border/30 px-4 py-4">
              <div className="size-8 shrink-0 animate-pulse rounded-full bg-[#0069D3]/5" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/4 animate-pulse rounded bg-[#0069D3]/5" />
                <div className="h-3 w-full animate-pulse rounded bg-[#0069D3]/5" />
                <div className="h-3 w-3/4 animate-pulse rounded bg-[#0069D3]/5" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {canViewComments && !isLoading && comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-[#0069D3]/8 text-[#0069D3]">
            <MessageSquare className="size-6" strokeWidth={1.5} />
          </div>
          <p className="text-[15px] font-medium text-foreground/80">
            {t("noCommentsYet")}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] text-muted-foreground/50">
            {t("noCommentsDescription")}
          </p>
        </div>
      ) : null}

      {canViewComments && !isLoading && comments.length > 0 ? (
        <div className="space-y-2">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-xl border border-border/30 bg-background">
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
        <Avatar size="sm">
          <AvatarImage
            src={comment.user?.profile?.avatarUrl ?? undefined}
            alt={comment.user?.profile?.displayName ?? t("userAlt")}
          />
          <AvatarFallback className="text-[10px]">
            {comment.user?.profile?.displayName?.charAt(0)?.toUpperCase() ??
              "?"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13px] font-medium text-foreground/80">
              {comment.user?.profile?.displayName ??
                t("userFallback", { id: comment.user.id })}
            </span>
            <span className="text-foreground/20">·</span>
            <span className="text-[11px] text-muted-foreground/50">
              {formatDate(comment.createdAt)}
            </span>
            {wasEdited ? (
              <>
                <span className="text-foreground/20">·</span>
                <span className="text-[11px] italic text-muted-foreground/40">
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
                  className="w-full resize-none rounded-lg border border-border/60 bg-white/60 px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/50 focus:border-[#0069D3]/50 focus:outline-none focus:ring-1 focus:ring-[#0069D3]/20 dark:bg-white/[0.03]"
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
                  className="gap-1.5 bg-[#0069D3] text-white hover:bg-blue-600 dark:hover:bg-blue-500"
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
            <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/75">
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
                      ? "gap-1 text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20"
                      : "gap-1 text-muted-foreground/50 hover:bg-[#0069D3]/5 hover:text-[#0069D3] dark:hover:bg-blue-500/10"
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
                    <span className="text-xs tabular-nums">{likeCount}</span>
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
                      className="gap-1 text-muted-foreground hover:text-foreground"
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
                          className="gap-1 text-muted-foreground hover:text-red-500"
                        >
                          <Trash2 className="size-3.5" />
                          {t("delete")}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {t("deleteCommentTitle")}
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("deleteCommentDescription")}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleDelete}
                            className="bg-destructive text-white hover:bg-destructive/90"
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
