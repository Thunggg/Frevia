"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@repo/ui/components/shadcn/pagination";
import type {
  ForumCategoryListResponseType,
  ForumPostWithUserType,
  ForumTopActiveUserListResponseType,
  PaginationMeta,
} from "@shared/types";
import { buildSlugId } from "@/lib/slug-utils";
import { ArrowUpRight, MessageSquare } from "lucide-react";
import { CreateTalkDialog } from "./create-talk-dialog";
import "../../components/home-landing.css";

type FilterTab = "active" | "recent" | "unanswered" | "popular";

type ForumTalksViewProps = {
  posts: ForumPostWithUserType[];
  pagination: PaginationMeta | null;
  categories: ForumCategoryListResponseType;
  topUsers: ForumTopActiveUserListResponseType;
  currentUserId: number | null;
};

// Avatar mẫu hỗ trợ cho avatar stack của repliers nếu bài chưa có comment list chi tiết
const REPLIER_AVATARS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80",
];

export function ForumTalksView({
  posts,
  pagination,
  categories,
  topUsers,
  currentUserId,
}: ForumTalksViewProps) {
  const t = useTranslations("forum");
  const format = useFormatter();
  const [activeTab, setActiveTab] = useState<FilterTab>("active");

  const filterTabs: ReadonlyArray<{ key: FilterTab; label: string }> = [
    { key: "active", label: t("tabActive") },
    { key: "recent", label: t("tabRecent") },
    { key: "unanswered", label: t("tabUnanswered") },
    { key: "popular", label: t("tabPopular") },
  ];

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  let displayedPosts = [...posts];
  if (activeTab === "recent") {
    displayedPosts.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  } else if (activeTab === "unanswered") {
    displayedPosts = displayedPosts.filter((p) => p.commentCount === 0);
  } else if (activeTab === "popular") {
    displayedPosts.sort(
      (a, b) => b.commentCount + b.likeCount - (a.commentCount + a.likeCount),
    );
  }

  const unansweredPosts = posts.filter((p) => p.commentCount === 0).slice(0, 5);

  const formatDate = (dateString: string | Date) =>
    format.dateTime(new Date(dateString), {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const getPostLink = (post: ForumPostWithUserType) => {
    const cat = post.categoryId
      ? categoryMap.get(post.categoryId)
      : categories[0];
    const catSlug = cat ? buildSlugId(cat.slug, cat.id) : "general-1";
    return `/forum/${catSlug}/${buildSlugId(post.slug, post.id)}`;
  };

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] text-[var(--lp-fg)]">
      {/* ── Top Bar & Filter Tabs ── */}
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-8 lg:px-[var(--lp-gutter)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="display-head text-2xl sm:text-4xl">
              {t("talksTitle")}
            </h1>

            <CreateTalkDialog
              categories={categories}
              currentUserId={currentUserId}
            />
          </div>

          <div className="mt-6 flex items-center gap-1 overflow-x-auto border-t border-[var(--lp-ring)] pt-1">
            {filterTabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`cursor-pointer border-b-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.08em] transition-colors whitespace-nowrap ${
                    isActive
                      ? "border-[var(--lp-accent)] font-semibold text-[var(--lp-fg)]"
                      : "border-transparent text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Main 2-Column Content ── */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* ── Left Column: Discussions Feed ── */}
          <div className="lg:col-span-8">
            {displayedPosts.length === 0 ? (
              <div className="border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
                <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                  <MessageSquare className="size-5" />
                </div>
                <p className="text-base font-medium text-[var(--lp-fg)]">
                  {t("noPostsYet")}
                </p>
                <p className="mt-1.5 text-xs text-[var(--lp-fg-muted)]">
                  {t("beFirst")}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--lp-ring)] border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
                {displayedPosts.map((post) => {
                  const category = post.categoryId
                    ? categoryMap.get(post.categoryId)
                    : null;
                  const authorName =
                    post.user?.profile?.displayName ||
                    t("userFallback", { id: post.userId });

                  return (
                    <article
                      key={post.id}
                      className="group flex items-center justify-between gap-4 px-5 py-5 transition-colors hover:bg-[var(--lp-bg)] hover:outline-1 hover:-outline-offset-1 hover:outline-[var(--lp-accent)] sm:px-6"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                        <Avatar className="size-10 shrink-0 rounded-none border border-[var(--lp-ring)]">
                          <AvatarImage
                            src={post.user?.profile?.avatarUrl ?? undefined}
                            alt={authorName}
                            className="rounded-none object-cover"
                          />
                          <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs font-semibold text-[var(--lp-fg)]">
                            {authorName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-[var(--lp-accent)]"
                              aria-hidden="true"
                            />
                            <Link
                              href={getPostLink(post)}
                              className="line-clamp-1 text-sm font-medium tracking-[-0.015em] text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)] sm:text-base"
                            >
                              {post.title}
                            </Link>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--lp-fg-muted)]">
                            <span className="font-medium text-[var(--lp-fg-sub)]">
                              {authorName}
                            </span>
                            <span className="font-mono text-[11px] uppercase tracking-[0.04em]">
                              {formatDate(post.createdAt)}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums uppercase tracking-[0.04em]">
                              {t("repliesCount", { count: post.commentCount })}
                            </span>
                            {category ? (
                              <Link
                                href={`/forum/${buildSlugId(category.slug, category.id)}`}
                                className="inline-flex items-center gap-1.5 border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-accent)] transition-colors hover:border-[var(--lp-accent)]"
                              >
                                <span>{category.name}</span>
                                <ArrowUpRight className="size-3" />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 pl-2">
                        {post.commentCount > 0 ? (
                          <div className="flex -space-x-2 overflow-hidden">
                            {REPLIER_AVATARS.slice(
                              0,
                              Math.min(3, Math.max(1, post.commentCount)),
                            ).map((avatar, i) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={i}
                                src={avatar}
                                alt="Replier"
                                className="inline-block size-6 rounded-full object-cover ring-2 ring-[var(--lp-bg)] sm:size-7"
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="v-chip hidden sm:inline-flex">
                            <span className="v-chip__dot" />
                            {t("zeroComments")}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 ? (
              <div className="mt-8 border-t border-[var(--lp-ring)] pt-6">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href={`/forum?page=${Math.max(1, pagination.page - 1)}`}
                        className={
                          pagination.page <= 1
                            ? "pointer-events-none rounded-none opacity-40"
                            : "rounded-none"
                        }
                      />
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        isActive
                        className="rounded-none font-mono"
                      >
                        {pagination.page}
                      </PaginationLink>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext
                        href={`/forum?page=${Math.min(pagination.totalPages, pagination.page + 1)}`}
                        className={
                          pagination.page >= pagination.totalPages
                            ? "pointer-events-none rounded-none opacity-40"
                            : "rounded-none"
                        }
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            ) : null}
          </div>

          {/* ── Right Column: Architectural Sidebar ── */}
          <aside className="space-y-6 lg:col-span-4">
            {/* 1. Forum Categories Index */}
            {categories.length > 0 && (
              <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
                <div className="flex items-center justify-between border-b border-[var(--lp-ring)] px-5 py-4">
                  <span className="mono-label">{t("categoriesTitle")}</span>
                  <span className="mono-label tabular-nums">
                    {categories.length}
                  </span>
                </div>
                <div className="divide-y divide-[var(--lp-ring)]">
                  {categories.slice(0, 8).map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/forum/${buildSlugId(cat.slug, cat.id)}`}
                      className="group flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--lp-surface)]"
                    >
                      <span className="truncate text-xs font-medium text-[var(--lp-fg)] group-hover:text-[var(--lp-accent)]">
                        {cat.name}
                      </span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-[var(--lp-fg-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--lp-accent)]" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Top Contributors */}
            <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
              <div className="border-b border-[var(--lp-ring)] px-5 py-4">
                <span className="mono-label text-[var(--lp-accent)]">
                  {t("topContributors")}
                </span>
                <p className="mt-1 text-xs text-[var(--lp-fg-muted)]">
                  {t("topContributorsDesc")}
                </p>
              </div>

              <div className="divide-y divide-[var(--lp-ring)]">
                {topUsers.map((user, idx) => {
                  const displayName =
                    user.displayName || t("userFallback", { id: user.id });

                  return (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <Avatar className="size-6 shrink-0 rounded-none border border-[var(--lp-ring)]">
                          <AvatarImage
                            src={user.avatarUrl ?? undefined}
                            alt={displayName}
                            className="rounded-none object-cover"
                          />
                          <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-[10px]">
                            {displayName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="truncate font-medium text-[var(--lp-fg)]">
                          {displayName}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                        <MessageSquare className="size-3" />
                        <span>{user.postCount + (user.commentCount || 0)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Unanswered Talks */}
            <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface)]">
              <div className="border-b border-[var(--lp-ring)] px-5 py-4">
                <span className="mono-label">{t("unansweredTalks")}</span>
                <p className="mt-1 text-xs text-[var(--lp-fg-muted)]">
                  {t("unansweredTalksDesc")}
                </p>
              </div>

              <div className="divide-y divide-[var(--lp-ring)]">
                {unansweredPosts.length === 0 ? (
                  <p className="px-5 py-4 text-xs text-[var(--lp-fg-muted)]">
                    {t("allTalksAnswered")}
                  </p>
                ) : (
                  unansweredPosts.map((post) => {
                    const authorName =
                      post.user?.profile?.displayName ||
                      t("userFallback", { id: post.userId });

                    return (
                      <div key={post.id} className="space-y-1.5 px-5 py-4">
                        <div className="flex items-center gap-2 text-[11px] text-[var(--lp-fg-muted)]">
                          <Avatar className="size-4 shrink-0 rounded-none border border-[var(--lp-ring)]">
                            <AvatarImage
                              src={post.user?.profile?.avatarUrl ?? undefined}
                              alt={authorName}
                              className="rounded-none object-cover"
                            />
                            <AvatarFallback className="rounded-none text-[9px]">
                              {authorName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span>
                            <strong className="font-medium text-[var(--lp-fg)]">
                              {authorName}
                            </strong>{" "}
                            {t("postedBy")}
                          </span>
                        </div>

                        <Link
                          href={getPostLink(post)}
                          className="line-clamp-2 block text-xs font-medium text-[var(--lp-fg)] transition-colors hover:text-[var(--lp-accent)]"
                        >
                          {post.title}
                        </Link>

                        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                          <MessageSquare className="size-2.5" />
                          <span>{t("zeroComments")}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
