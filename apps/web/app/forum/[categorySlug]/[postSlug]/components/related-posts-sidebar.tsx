"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Calendar } from "@/components/icons";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";

import { useForumPosts } from "@/hooks/use-forum";
import { buildSlugId } from "@/lib/slug-utils";

type RelatedPostsSidebarProps = {
  categoryId: number;
  categorySlug: string;
  currentPostId: number;
};

export function RelatedPostsSidebar({
  categoryId,
  categorySlug,
  currentPostId,
}: RelatedPostsSidebarProps) {
  const t = useTranslations("forum");
  const format = useFormatter();
  const { data, isLoading } = useForumPosts({
    categoryId,
    page: 1,
    limit: 4,
  });

  const formatDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      month: "short",
      day: "numeric",
    });

  const posts = (data?.posts ?? []).filter((p) => p.id !== currentPostId).slice(0, 3);

  if (isLoading) {
    return (
      <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-4">
        <div className="mb-4 h-4 w-32 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <div className="size-8 shrink-0 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-3/4 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
                <div className="h-2.5 w-1/2 animate-pulse rounded-none bg-[var(--lp-fg)]/10" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (posts.length === 0) return null;

  return (
    <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-4">
      <h3 className="mb-3 border-b border-[var(--lp-ring)] pb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg-muted)]">
        {t("relatedPosts")}
      </h3>
      <div className="space-y-1">
        {posts.map((post) => (
          <Link
            key={post.id}
            href={`/forum/${buildSlugId(categorySlug, categoryId)}/${buildSlugId(post.slug, post.id)}`}
            className="flex gap-3 rounded-none p-2 transition-colors hover:bg-[var(--lp-surface)]"
          >
            <Avatar size="sm" className="mt-0.5 rounded-none border border-[var(--lp-ring)]">
              <AvatarImage
                src={post.user?.profile?.avatarUrl ?? undefined}
                alt={post.user?.profile?.displayName ?? t("userAlt")}
                className="rounded-none object-cover"
              />
              <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-[10px]">
                {post.user?.profile?.displayName?.charAt(0)?.toUpperCase() ?? "?"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[13px] font-medium leading-snug text-[var(--lp-fg)]">
                {post.title}
              </p>
              <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] text-[var(--lp-fg-muted)]">
                <span className="truncate">
                  {post.user?.profile?.displayName ??
                    t("userFallback", { id: post.userId })}
                </span>
                <span className="text-[var(--lp-fg-dim)]">/</span>
                <span className="inline-flex items-center gap-0.5">
                  <Calendar className="size-2.5" />
                  {formatDate(post.createdAt)}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
      <Link
        href={`/forum/${buildSlugId(categorySlug, categoryId)}`}
        className="mt-3 block border-t border-[var(--lp-ring)] pt-3 text-center font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-accent)] transition-colors hover:underline"
      >
        {t("viewAllPosts")} →
      </Link>
    </div>
  );
}
