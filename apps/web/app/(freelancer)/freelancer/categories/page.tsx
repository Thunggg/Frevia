import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import jobCategoryServerRequest from "@/apiRequests/job-category.server";
import { Button } from "@repo/ui/components/shadcn/button";

import { CategoryListContent } from "./_components/category-list-content";

type CategoriesSearchParams = Promise<{
  search?: string;
  page?: string;
}>;

type CategoriesPageProps = {
  searchParams: CategoriesSearchParams;
};

const CATEGORY_PAGE_SIZE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobCategories");

  return {
    title: t("metaTitle"),
    description: t("listSubtitle"),
  };
}

// UC-46.06 — View Job Category List (Freelancer).
export default async function FreelancerCategoriesPage({
  searchParams,
}: CategoriesPageProps) {
  const params = await searchParams;
  const parsedPage = Number(params.page);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const search = params.search?.trim().slice(0, 100) || undefined;
  const t = await getTranslations("jobCategories");

  const [result, suggestionsResult] = await Promise.all([
    jobCategoryServerRequest.getJobCategories({
      page,
      limit: CATEGORY_PAGE_SIZE,
      search,
    }),
    jobCategoryServerRequest
      .getJobCategories({ page: 1, limit: 50 })
      .catch(() => null),
  ]);

  // EX-01: không tải được danh mục (lỗi hệ thống/kết nối).
  if (!result) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#ffffff] px-4 py-16 font-sans dark:bg-[#090a0c]">
        <div className="w-full max-w-md rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] p-8 text-center dark:border-white/12 dark:bg-[#121416]">
          <h1 className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
            {t("loadFailedTitle")}
          </h1>
          <p className="mt-2 text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("loadFailedDescription")}
          </p>
          <Button
            asChild
            variant="outline"
            className="mt-5 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
          >
            <Link href="/freelancer/categories">{t("tryAgain")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
    const nextParams = new URLSearchParams();
    if (search) nextParams.set("search", search);
    if (result.pagination.totalPages > 1) {
      nextParams.set("page", String(result.pagination.totalPages));
    }
    const qs = nextParams.toString();
    redirect(qs ? `/freelancer/categories?${qs}` : "/freelancer/categories");
  }

  const suggestionSource =
    suggestionsResult?.jobCategories ?? result.jobCategories;
  const popularCategories = [...suggestionSource]
    .sort((a, b) => b.jobCount - a.jobCount)
    .slice(0, 6);

  return (
    <CategoryListContent
      initialCategories={result.jobCategories}
      popularCategories={popularCategories}
      initialPagination={result.pagination}
      initialSearch={search ?? ""}
    />
  );
}
