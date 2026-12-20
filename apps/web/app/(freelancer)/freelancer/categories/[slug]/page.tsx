import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import jobCategoryServerRequest from "@/apiRequests/job-category.server";
import { Button } from "@repo/ui/components/shadcn/button";

import { CategoryDetailContent } from "../_components/category-detail-content";

type CategoryDetailParams = Promise<{ slug: string }>;

type CategoryDetailSearchParams = Promise<{
  page?: string;
  limit?: string;
  search?: string;
}>;

type CategoryDetailPageProps = {
  params: CategoryDetailParams;
  searchParams: CategoryDetailSearchParams;
};

const CATEGORY_JOB_PAGE_SIZE = 10;

export async function generateMetadata({
  params,
}: CategoryDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { data: jobCategory } =
    await jobCategoryServerRequest.getJobCategoryDetail(slug);

  if (!jobCategory) {
    return {};
  }

  return {
    title: jobCategory.name,
    description: jobCategory.description ?? undefined,
  };
}

// UC-46.07 — View Job Category Detail (Freelancer).
export default async function FreelancerCategoryDetailPage({
  params,
  searchParams,
}: CategoryDetailPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const parsedPage = Number(query.page);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit = Number(query.limit) === 20 ? 20 : CATEGORY_JOB_PAGE_SIZE;
  const search = query.search?.trim().slice(0, 100) || undefined;
  const t = await getTranslations("jobCategories");

  const { data: jobCategory, status } =
    await jobCategoryServerRequest.getJobCategoryDetail(slug, {
      page,
      limit,
      search,
    });

  // EX-01: danh mục không tồn tại (hoặc đã bị xoá/vô hiệu hoá).
  if (!jobCategory && status === 404) {
    notFound();
  }

  // EX-02: không tải được chi tiết do lỗi hệ thống.
  if (!jobCategory) {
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
            <Link href="/freelancer/categories">{t("backToCategories")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (
    jobCategory.pagination.totalPages > 0 &&
    page > jobCategory.pagination.totalPages
  ) {
    const nextParams = new URLSearchParams();
    if (search) nextParams.set("search", search);
    if (limit === 20) nextParams.set("limit", "20");
    if (jobCategory.pagination.totalPages > 1) {
      nextParams.set("page", String(jobCategory.pagination.totalPages));
    }
    const qs = nextParams.toString();
    redirect(
      qs
        ? `/freelancer/categories/${jobCategory.slug}?${qs}`
        : `/freelancer/categories/${jobCategory.slug}`,
    );
  }

  return (
    <CategoryDetailContent
      jobCategory={jobCategory}
      initialSearch={search ?? ""}
    />
  );
}
