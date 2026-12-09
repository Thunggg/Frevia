"use client";

import { Suspense } from "react";

import type { ForumPostFilterType, ForumPostWithUserType } from "@shared/types";

import { useForumPosts, useForumTopPosts } from "@/hooks/use-forum";

import { ForumPostList } from "./forum-post-list";

type ForumPostListWrapperProps = {
  filter: ForumPostFilterType;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  currentSearch?: string;
  currentUserId: number | null;
  isMyPosts: boolean;
};

function ListSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="h-11 w-full max-w-md animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        <div className="flex gap-2">
          <div className="h-11 w-28 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <div className="h-11 w-28 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <div className="h-11 w-[120px] animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="order-2 lg:order-1 lg:col-span-4">
          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
            <div className="h-5 w-40 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-start gap-3 py-2">
                <div className="size-7 shrink-0 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-4/5 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                  <div className="h-3 w-24 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="order-1 space-y-0 lg:order-2 lg:col-span-8">
          <div className="mb-4 h-4 w-48 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
          <div className="divide-y divide-[#090a0c]/12 border-y border-[#090a0c]/12 dark:divide-white/10 dark:border-white/10">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="space-y-3 px-3 py-6 sm:px-5 sm:py-7"
              >
                <div className="h-6 w-3/5 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <div className="h-4 w-full animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <div className="h-4 w-4/5 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                <div className="flex items-center gap-3 pt-1">
                  <div className="size-8 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                  <div className="h-4 w-28 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                  <div className="h-4 w-24 animate-pulse rounded-none bg-[#090a0c]/8 dark:bg-white/8" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ForumPostListWrapper({
  filter,
  categoryId,
  categorySlug,
  categoryName,
  currentSearch,
  currentUserId,
  isMyPosts,
}: ForumPostListWrapperProps) {
  const { data: postsData, isLoading: isLoadingPosts } = useForumPosts(filter);
  const { data: topPosts, isLoading: isLoadingTopPosts } = useForumTopPosts(
    3,
    categoryId,
  );

  if (isLoadingPosts || isLoadingTopPosts) {
    return <ListSkeleton />;
  }

  const posts: ForumPostWithUserType[] = postsData?.posts ?? [];
  const pagination = postsData?.pagination ?? {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  };

  const filteredPosts = currentSearch
    ? posts.filter((p) =>
        p.title.toLowerCase().includes(currentSearch.toLowerCase()),
      )
    : posts;

  return (
    <Suspense fallback={<ListSkeleton />}>
      <ForumPostList
        posts={filteredPosts}
        pagination={pagination}
        categoryId={categoryId}
        categorySlug={categorySlug}
        categoryName={categoryName}
        currentSearch={currentSearch}
        currentUserId={currentUserId}
        isMyPosts={isMyPosts}
        topPosts={topPosts ?? []}
      />
    </Suspense>
  );
}
