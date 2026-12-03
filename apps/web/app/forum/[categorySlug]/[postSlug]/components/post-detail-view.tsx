"use client";

import { useCallback, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Calendar,
  MessageSquare,
  Trash2,
} from "@/components/icons";
import { ForumLikeHeart } from "@/components/forum-like-heart";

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
import { toast } from "@repo/ui/components/shadcn/sonner";
import type { ViewForumPostDetailResponseType } from "@shared/types";

import {
  useDeletePost,
  useForumComments,
  useForumPostLikes,
  useTogglePostLike,
} from "@/hooks/use-forum";
import { useActionPermission } from "@/hooks/use-action-permission";
import { buildSlugId } from "@/lib/slug-utils";
import { LanguageSwitcher } from "@/components/language-switcher";

import { CommentSection } from "./comment-section";
import { EditPostDialog } from "./edit-post-dialog";
import { PostLikesDialog } from "./post-likes-dialog";
import { ReportDialog } from "./report-dialog";
import { RelatedPostsSidebar } from "./related-posts-sidebar";
import "@/app/components/home-landing.css";

type PostDetailViewProps = {
  post: ViewForumPostDetailResponseType;
  categoryId: number;
  categorySlug: string;
  currentUserId: number | null;
};

export function PostDetailView({
  post,
  categoryId,
  categorySlug,
  currentUserId,
}: PostDetailViewProps) {
  const router = useRouter();
  const t = useTranslations("forum");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { can } = useActionPermission();
  const isAuthor = currentUserId === post.userId;
  const canEditPost = can("PATCH", "/api/forums/posts/:id");
  const canDeletePost = can("DELETE", "/api/forums/posts/:id");
  const canLikePost = can("POST", "/api/forums/posts/:id/like");
  const canViewComments = can("GET", "/api/forums/posts/:postId/comments");
  const canReportPost = can("POST", "/api/forums/posts/:postId/reports");
  const resolvedCategoryId = post.category?.id ?? categoryId;
  const categoryName = post.category?.name ?? t("categoryFallback");

  const { data: likes } = useForumPostLikes(post.id, !!currentUserId);
  const { data: commentsData } = useForumComments(
    post.id,
    1,
    50,
    Boolean(currentUserId) && canViewComments,
  );

  const { mutate: triggerPostLike } = useTogglePostLike(
    post.id,
    currentUserId,
    {
      onError: (error) => {
        toast.error(
          error instanceof Error ? error.message : t("genericError"),
        );
      },
    },
  );
  const deletePost = useDeletePost();

  const liked =
    currentUserId && likes
      ? likes.some((l: { userId: number }) => l.userId === currentUserId)
      : false;
  const likeCount = likes?.length ?? 0;
  const commentTotal = commentsData?.pagination.total ?? 0;

  const [displayTitle, setDisplayTitle] = useState(post.title);
  const [displayContent, setDisplayContent] = useState(post.content);

  const handleToggleLike = useCallback(() => {
    if (!currentUserId) {
      router.push("/login");
      return;
    }
    triggerPostLike();
  }, [currentUserId, router, triggerPostLike]);

  const handleDeletePost = useCallback(() => {
    deletePost.mutate(post.id, {
      onSuccess: () => {
        router.push(`/forum/${buildSlugId(categorySlug, resolvedCategoryId)}`);
      },
    });
  }, [deletePost, post.id, categorySlug, resolvedCategoryId, router]);

  const handlePostUpdated = useCallback((title: string, content: string) => {
    setDisplayTitle(title);
    setDisplayContent(content);
  }, []);

  const wasEdited =
    new Date(post.updatedAt).getTime() !== new Date(post.createdAt).getTime();

  const formatPostDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] text-[var(--lp-fg)]">
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-10">
          <div className="flex items-center justify-between gap-4">
            <nav className="mono-label flex flex-wrap items-center gap-2">
              <Link
                href="/forum"
                className="transition-colors hover:text-[var(--lp-accent)]"
              >
                {tCommon("forum")}
              </Link>
              <span className="text-[var(--lp-fg-dim)]">/</span>
              <Link
                href={`/forum/${buildSlugId(categorySlug, resolvedCategoryId)}`}
                className="transition-colors hover:text-[var(--lp-accent)]"
              >
                {categoryName}
              </Link>
              <span className="text-[var(--lp-fg-dim)]">/</span>
              <span className="max-w-[180px] truncate text-[var(--lp-fg)] sm:max-w-[320px]">
                {displayTitle}
              </span>
            </nav>
            <LanguageSwitcher />
          </div>

          <p className="mt-4 text-xs text-[var(--lp-fg-muted)]">
            {t("discussionIn")}{" "}
            <Link
              href={`/forum/${buildSlugId(categorySlug, resolvedCategoryId)}`}
              className="font-mono uppercase tracking-[0.06em] text-[var(--lp-accent)] transition-colors hover:underline"
            >
              {categoryName}
            </Link>
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-12">
        <div className="flex flex-col gap-10 lg:flex-row">
          <article className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-4">
              <h1 className="display-head text-2xl sm:text-4xl">
                {displayTitle}
              </h1>
            {isAuthor && (canEditPost || canDeletePost) ? (
              <div className="flex shrink-0 items-center gap-1">
                {canEditPost ? (
                  <EditPostDialog
                    postId={post.id}
                    initialTitle={displayTitle}
                    initialContent={displayContent}
                    onUpdated={handlePostUpdated}
                  />
                ) : null}
                {canDeletePost ? (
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
                          {t("deletePostTitle")}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          {t("deletePostDescription")}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDeletePost}
                          className="bg-destructive text-white hover:bg-destructive/90"
                        >
                          {t("delete")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex items-center gap-3 border-b border-[var(--lp-ring)] pb-6">
            <Avatar className="rounded-none border border-[var(--lp-ring)]">
              <AvatarImage
                src={post.user?.profile?.avatarUrl ?? undefined}
                alt={post.user?.profile?.displayName ?? t("userAlt")}
                className="rounded-none object-cover"
              />
              <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs">
                {post.user?.profile?.displayName?.charAt(0)?.toUpperCase() ??
                  "?"}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-foreground/80">
                {post.user?.profile?.displayName ??
                  t("userFallback", { id: post.userId })}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground/50">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3 text-[#0069D3]/60" />
                  {formatPostDate(post.createdAt)}
                </span>
                {wasEdited ? (
                  <>
                    <span className="text-foreground/20">·</span>
                    <span>
                      {t("editedAt", {
                        date: formatPostDate(post.updatedAt),
                      })}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div
            className="post-content mt-8 max-w-prose text-[15px] leading-8 text-foreground/90 [&_a]:text-[#0069D3] [&_a]:underline-offset-2 hover:[&_a]:underline [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:text-foreground [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-4 [&_p:last-child]:mb-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: displayContent }}
          />

          <div className="mt-8 flex flex-wrap items-center gap-1 border-y border-border/40 py-3">
            {canLikePost ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleToggleLike}
                className={
                  liked
                    ? "gap-1.5 px-3 text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20"
                    : "gap-1.5 px-3 text-muted-foreground/60 hover:bg-[#0069D3]/5 hover:text-[#0069D3] dark:hover:bg-blue-500/10"
                }
              >
                <motion.span
                  key={liked ? "liked" : "unliked"}
                  initial={{ scale: 0.4, rotate: -14 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 14 }}
                  className="flex items-center"
                >
                  <ForumLikeHeart liked={liked} className="size-5" />
                </motion.span>
                <span className="text-sm font-medium tabular-nums">
                  {likeCount}
                </span>
              </Button>
            ) : null}

            <div className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-muted-foreground">
              <MessageSquare className="size-5" />
              <span className="font-medium tabular-nums">{commentTotal}</span>
            </div>

            {!isAuthor && currentUserId && canReportPost ? (
              <ReportDialog postId={post.id} />
            ) : null}
          </div>

          <div className="mt-2">
            <PostLikesDialog postId={post.id} count={likeCount} />
          </div>

          <div className="mt-10">
            <CommentSection postId={post.id} currentUserId={currentUserId} />
          </div>
        </article>

          <aside className="w-full shrink-0 lg:w-72 lg:pt-10">
            <div className="lg:sticky lg:top-20">
              <RelatedPostsSidebar
                categoryId={resolvedCategoryId}
                categorySlug={categorySlug}
                currentPostId={post.id}
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
