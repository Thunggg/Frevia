import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";

import authServerRequest from "@/apiRequests/auth.server";
import forumServerRequest from "@/apiRequests/forum.server";
import { extractIdFromSlug } from "@/lib/slug-utils";

import { ForumPostListWrapper } from "./components/forum-post-list-wrapper";
import { LanguageSwitcher } from "@/components/language-switcher";
import "@/app/components/home-landing.css";

type ForumCategoryDetailPageProps = {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<{ page?: string; limit?: string; search?: string; myPosts?: string }>;
};

export default async function ForumCategoryDetailPage({
  params,
  searchParams,
}: ForumCategoryDetailPageProps) {
  const { categorySlug } = await params;
  const { page, limit, search, myPosts } = await searchParams;
  const tCommon = await getTranslations("common");
  const categoryId = extractIdFromSlug(categorySlug);

  if (!categoryId) {
    notFound();
  }

  const [category, user] = await Promise.all([
    forumServerRequest.getCategoryById(categoryId),
    authServerRequest.getMe(),
  ]);

  if (!category) {
    notFound();
  }

  const currentUserId = user?.id ?? null;

  const filter = {
    page: Number(page) || 1,
    limit: Number(limit) || 10,
    categoryId: category.id,
    userId: myPosts === "1" && currentUserId ? currentUserId : undefined,
  };

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] text-[var(--lp-fg)]">
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-12">
          <div className="flex items-center justify-between gap-4">
            <nav className="mono-label flex items-center gap-2">
              <Link
                href="/forum"
                className="transition-colors hover:text-[var(--lp-accent)]"
              >
                {tCommon("forum")}
              </Link>
              <span className="text-[var(--lp-fg-dim)]">/</span>
              <span className="max-w-[220px] truncate text-[var(--lp-fg)]">
                {category.name}
              </span>
            </nav>
            <LanguageSwitcher />
          </div>

          <h1 className="display-head mt-5 text-2xl sm:text-4xl">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--lp-fg-sub)] sm:text-base">
              {category.description}
            </p>
          ) : null}
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-12">
        <ForumPostListWrapper
          filter={filter}
          categoryId={category.id}
          categorySlug={category.slug}
          categoryName={category.name}
          currentSearch={search}
          currentUserId={currentUserId}
          isMyPosts={myPosts === "1"}
        />
      </div>
    </div>
  );
}
