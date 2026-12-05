"use client";

import { useCallback, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Inbox,
  MessageSquare,
  Search,
  User,
  X,
} from "@/components/icons";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@repo/ui/components/shadcn/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";
import type {
  ForumPostWithUserType,
  ForumTopPostType,
  PaginationMeta,
} from "@shared/types";

import { buildSlugId } from "@/lib/slug-utils";

import { CreatePostDialog } from "./create-post-dialog";

type ForumPostListProps = {
  posts: ForumPostWithUserType[];
  pagination: PaginationMeta;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  currentSearch?: string;
  currentUserId: number | null;
  isMyPosts: boolean;
  topPosts: ForumTopPostType[];
};

export function ForumPostList({
  posts,
  pagination,
  categoryId,
  categorySlug,
  categoryName,
  currentSearch,
  currentUserId,
  isMyPosts,
  topPosts,
}: ForumPostListProps) {
  const router = useRouter();
  const t = useTranslations("forum");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(currentSearch ?? "");

  const currentPage = pagination.page;
  const totalPages = pagination.totalPages;
  const limit = pagination.limit;
  const hasActiveFilters = Boolean(currentSearch) || isMyPosts;

  const navigateToPage = useCallback(
    (page: number, search?: string, newLimit?: number, myPosts?: boolean) => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(newLimit ?? limit));
      if (search) {
        params.set("search", search);
      }
      if (myPosts) {
        params.set("myPosts", "1");
      }

      startTransition(() => {
        router.push(`/forum/${buildSlugId(categorySlug, categoryId)}?${params.toString()}`);
      });
    },
    [router, categoryId, categorySlug, limit],
  );

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      navigateToPage(1, searchInput.trim(), undefined, isMyPosts);
    },
    [navigateToPage, searchInput, isMyPosts],
  );

  const handleLimitChange = useCallback(
    (value: string) => {
      navigateToPage(1, searchInput, Number(value), isMyPosts);
    },
    [navigateToPage, searchInput, isMyPosts],
  );

  const toggleMyPosts = useCallback(() => {
    navigateToPage(1, searchInput, undefined, !isMyPosts);
  }, [navigateToPage, searchInput, isMyPosts]);

  const clearSearch = useCallback(() => {
    setSearchInput("");
    navigateToPage(1, "", undefined, isMyPosts);
  }, [navigateToPage, isMyPosts]);

  const clearAllFilters = useCallback(() => {
    setSearchInput("");
    navigateToPage(1, "", undefined, false);
  }, [navigateToPage]);

  const getPageNumbers = (): (number | "ellipsis")[] => {
    const pages: (number | "ellipsis")[] = [];

    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
      return pages;
    }

    pages.push(1);
    if (currentPage > 3) pages.push("ellipsis");

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);

    if (currentPage < totalPages - 2) pages.push("ellipsis");
    if (totalPages > 1) pages.push(totalPages);

    return pages;
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="w-full max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" strokeWidth={1.75} />
            <Input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-11 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] pl-9 pr-9 text-sm focus:border-[var(--lp-accent)] focus:ring-0"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground/50 transition-colors hover:text-foreground"
                aria-label={t("clearSearch")}
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {currentUserId ? (
            <Button
              variant={isMyPosts ? "default" : "outline"}
              size="sm"
              className={`h-11 gap-2 rounded-none px-4 text-sm ${
                isMyPosts
                  ? "bg-[#0069D3] text-white hover:bg-[#0056b3]"
                  : "border-[var(--lp-ring)] text-[var(--lp-fg-sub)] hover:border-[var(--lp-accent)] hover:text-[var(--lp-fg)]"
              }`}
              onClick={toggleMyPosts}
              aria-pressed={isMyPosts}
            >
              <User className="size-4 shrink-0" />
              {t("myPosts")}
            </Button>
          ) : null}
          <CreatePostDialog
            categoryId={categoryId}
            categorySlug={categorySlug}
            categoryName={categoryName}
            currentUserId={currentUserId}
          />
          <Select value={String(limit)} onValueChange={handleLimitChange}>
            <SelectTrigger className="h-11 w-[120px] rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] font-mono text-xs text-[var(--lp-fg-sub)]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5">{t("perPage", { count: 5 })}</SelectItem>
              <SelectItem value="10">{t("perPage", { count: 10 })}</SelectItem>
              <SelectItem value="20">{t("perPage", { count: 20 })}</SelectItem>
              <SelectItem value="50">{t("perPage", { count: 50 })}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Filter chips */}
      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-muted-foreground/50">
            {t("filtersLabel")}
          </span>
          {currentSearch ? (
            <button
              type="button"
              onClick={clearSearch}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-none border border-[var(--lp-accent)]/30 bg-[var(--lp-accent-glow)] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[var(--lp-accent)] transition-colors hover:border-[var(--lp-accent)]"
            >
              &quot;{currentSearch}&quot;
              <X className="size-3" />
            </button>
          ) : null}
          {isMyPosts ? (
            <button
              type="button"
              onClick={() => navigateToPage(1, searchInput, undefined, false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-none border border-[var(--lp-accent)]/30 bg-[var(--lp-accent-glow)] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[var(--lp-accent)] transition-colors hover:border-[var(--lp-accent)]"
            >
              {t("myPosts")}
              <X className="size-3" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-[12px] font-medium text-muted-foreground/50 transition-colors hover:text-[#0069D3]"
          >
            {t("clearAll")}
          </button>
        </div>
      ) : null}

      {/* Main grid */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Trending sidebar */}
        <aside className="order-2 lg:order-1 lg:col-span-4">
          <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
            <div className="border-b border-[var(--lp-ring)] px-5 py-4">
              <h2 className="mono-label text-[var(--lp-accent)]">
                {t("trendingIn", { category: categoryName })}
              </h2>
            </div>
            {topPosts.length === 0 ? (
              <p className="px-5 py-4 text-xs text-[var(--lp-fg-muted)]">
                {t("noTrendingPosts")}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--lp-ring)]">
                {topPosts.map((post, index) => (
                  <li key={post.id}>
                    <Link
                      href={`/forum/${buildSlugId(categorySlug, post.categoryId ?? categoryId)}/${buildSlugId(post.slug, post.id)}`}
                      className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-[var(--lp-surface)]"
                    >
                      <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="line-clamp-2 text-xs font-medium leading-snug text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)]">
                          {post.title}
                        </p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Heart className="size-3 text-[var(--lp-accent)]" />
                            {post.likeCount}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="size-3" />
                            {post.commentCount}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Post list */}
        <div className="order-1 lg:order-2 lg:col-span-8">
          {pagination.total > 0 ? (
            <p className="mb-4 text-sm text-muted-foreground/50">
              {t("showing")}{" "}
              <span className="font-medium text-foreground/70">
                {Math.min((currentPage - 1) * limit + 1, pagination.total)}–
                {Math.min(currentPage * limit, pagination.total)}
              </span>{" "}
              {t("of")}{" "}
              <span className="font-medium text-foreground/70">
                {pagination.total}
              </span>{" "}
              {tCommon("posts", { count: pagination.total })}
              {isMyPosts ? ` ${t("yours")}` : ""}
            </p>
          ) : null}

          <div
            className={`transition-opacity ${
              isPending ? "pointer-events-none opacity-50" : ""
            }`}
          >
            {posts.length === 0 ? (
              <div className="border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
                <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                  <Inbox className="size-5" strokeWidth={1.5} />
                </div>
                <p className="text-base font-medium text-[var(--lp-fg)]">
                  {isMyPosts
                    ? t("noPostsHere")
                    : currentSearch
                      ? t("noPostsFound")
                      : t("noPostsYet")}
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                  {isMyPosts
                    ? t("createToStart")
                    : currentSearch
                      ? t("noResultsFor", { query: currentSearch })
                      : t("beFirst")}
                </p>
                {hasActiveFilters ? (
                  <Button
                    size="sm"
                    className="mt-6 h-9 rounded-none bg-[var(--lp-accent)] font-mono text-xs uppercase tracking-[0.06em] text-white hover:bg-[var(--lp-hero-cta-hover)]"
                    onClick={clearAllFilters}
                  >
                    {t("clearFilters")}
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="divide-y divide-[var(--lp-ring)] border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
                {posts.map((post) => (
                  <div
                    key={post.id}
                    className="group flex items-center justify-between gap-4 px-5 py-5 transition-colors hover:bg-[var(--lp-bg)] hover:outline-1 hover:-outline-offset-1 hover:outline-[var(--lp-accent)] sm:px-6"
                  >
                    {/* Left: Author Avatar + Title + Meta */}
                    <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                      <Avatar className="size-10 shrink-0 rounded-none border border-[var(--lp-ring)]">
                        <AvatarImage
                          src={post.user?.profile?.avatarUrl ?? undefined}
                          alt={
                            post.user?.profile?.displayName ??
                            t("userFallback", { id: post.userId })
                          }
                          className="rounded-none object-cover"
                        />
                        <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs font-semibold text-[var(--lp-fg)]">
                          {post.user?.profile?.displayName
                            ?.charAt(0)
                            ?.toUpperCase() ?? "?"}
                        </AvatarFallback>
                      </Avatar>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          <span className="size-1.5 shrink-0 rounded-none bg-[var(--lp-accent)]" />
                          <Link
                            href={`/forum/${buildSlugId(categorySlug, categoryId)}/${buildSlugId(post.slug, post.id)}`}
                            className="line-clamp-1 text-sm font-medium tracking-[-0.015em] text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)] sm:text-base"
                          >
                            {post.title}
                          </Link>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-[var(--lp-fg-muted)]">
                          <span className="font-medium text-[var(--lp-fg-sub)]">
                            {post.user?.profile?.displayName ??
                              t("userFallback", { id: post.userId })}
                          </span>
                          <span className="font-mono text-[11px] uppercase tracking-[0.04em]">
                            {format.dateTime(new Date(post.createdAt), {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums uppercase tracking-[0.04em]">
                            {t("repliesCount", { count: post.commentCount })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Repliers / interactions */}
                    <div className="shrink-0 pl-2">
                      {post.commentCount > 0 ? (
                        <span className="v-chip v-chip--active">
                          <span className="v-chip__dot" />
                          {t("repliesCount", { count: post.commentCount })}
                        </span>
                      ) : (
                        <span className="v-chip hidden sm:inline-flex">
                          <span className="v-chip__dot" />
                          {t("zeroComments")}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {totalPages > 1 ? (
            <div className="flex justify-center pt-8">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      label={tCommon("previous")}
                      ariaLabel={tCommon("previous")}
                      onClick={(e) => {
                        e.preventDefault();
                        if (currentPage > 1) {
                          navigateToPage(
                            currentPage - 1,
                            currentSearch,
                            undefined,
                            isMyPosts,
                          );
                        }
                      }}
                      aria-disabled={currentPage <= 1}
                      className={
                        currentPage <= 1
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                    />
                  </PaginationItem>

                  {getPageNumbers().map((pageNum, index) =>
                    pageNum === "ellipsis" ? (
                      <PaginationItem key={`ellipsis-${index}`}>
                        <PaginationEllipsis label={tCommon("morePages")} />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={pageNum}>
                        <PaginationLink
                          href="#"
                          isActive={pageNum === currentPage}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToPage(
                              pageNum,
                              currentSearch,
                              undefined,
                              isMyPosts,
                            );
                          }}
                        >
                          {pageNum}
                        </PaginationLink>
                      </PaginationItem>
                    ),
                  )}

                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      label={tCommon("next")}
                      ariaLabel={tCommon("next")}
                      onClick={(e) => {
                        e.preventDefault();
                        if (currentPage < totalPages) {
                          navigateToPage(
                            currentPage + 1,
                            currentSearch,
                            undefined,
                            isMyPosts,
                          );
                        }
                      }}
                      aria-disabled={currentPage >= totalPages}
                      className={
                        currentPage >= totalPages
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
