"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { useForumPost } from "@/hooks/use-forum";
import { buildSlugId } from "@/lib/slug-utils";

import { PostDetailView } from "./post-detail-view";
import { PostDetailSkeleton } from "./post-detail-skeleton";

type PostDetailWrapperProps = {
  postId: number;
  categoryId: number;
  categorySlug: string;
  postSlug: string;
  currentUserId: number | null;
};

export function PostDetailWrapper({
  postId,
  categoryId,
  categorySlug,
  currentUserId,
}: PostDetailWrapperProps) {
  const t = useTranslations("forum");
  const { data: post, isLoading: isLoadingPost } = useForumPost(postId);

  if (isLoadingPost) {
    return <PostDetailSkeleton />;
  }

  if (!post) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center sm:px-6">
        <div className="w-full rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-14 dark:border-white/15 dark:bg-[#121416]">
          <p className="text-lg font-medium text-[#090a0c] dark:text-[#f0f2f5]">
            {t("postNotFound")}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[#686c72] dark:text-[#9a9fa5]">
            {t("postNotFoundDescription")}
          </p>
          <Link
            href={`/forum/${buildSlugId(categorySlug, categoryId)}`}
            className="mt-6 inline-flex h-9 items-center border border-[#090a0c]/15 bg-[#ffffff] px-4 font-mono text-xs uppercase tracking-[0.06em] text-[#0069d3] transition-colors hover:border-[#0069d3] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#388efa] dark:hover:border-[#388efa]"
          >
            {t("backToCategory")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <PostDetailView
      post={post}
      categoryId={categoryId}
      categorySlug={categorySlug}
      currentUserId={currentUserId}
    />
  );
}
