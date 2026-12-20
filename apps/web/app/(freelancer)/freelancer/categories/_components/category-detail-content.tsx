"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { ArrowLeft, Loader2, Search, SearchX, X } from "@/components/icons";

import { Button } from "@repo/ui/components/shadcn/button";
import type { ViewJobCategoryDetailResponseType } from "@shared/types";
import { JobCardListSkeleton } from "../../../_components/freelancer-browse-skeletons";
import { JobCard } from "../../../_components/job-card";
import { JobPagination } from "../../../_components/job-pagination";
import "@/app/components/home-landing.css";

type CategoryDetailContentProps = {
  jobCategory: ViewJobCategoryDetailResponseType;
  initialSearch?: string;
};

const JOB_BASE_URL = "/freelancer/jobs";
const FIND_WORK_PATH = "/freelancer/search/jobs";
const CATEGORY_BASE_PATH = "/freelancer/categories";

/** UC-46.07 — chi tiết danh mục kèm tìm kiếm công việc đang mở thuộc danh mục. */
export function CategoryDetailContent({
  jobCategory,
  initialSearch = "",
}: CategoryDetailContentProps) {
  const router = useRouter();
  const t = useTranslations("jobCategories");
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(initialSearch);

  useEffect(() => {
    setSearchInput(initialSearch);
  }, [initialSearch]);

  const jobs = jobCategory.jobs ?? [];
  const pagination = jobCategory.pagination;

  const pushWithParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams();
    if (initialSearch) params.set("search", initialSearch);
    if (pagination.page > 1) params.set("page", String(pagination.page));
    if (pagination.limit !== 10) params.set("limit", String(pagination.limit));

    for (const [name, value] of Object.entries(updates)) {
      if (value === null || value === "") params.delete(name);
      else params.set(name, value);
    }

    const query = params.toString();
    startTransition(() => {
      router.push(
        query
          ? `${CATEGORY_BASE_PATH}/${jobCategory.slug}?${query}`
          : `${CATEGORY_BASE_PATH}/${jobCategory.slug}`,
      );
    });
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    pushWithParams({
      search: searchInput.trim().slice(0, 100) || null,
      page: null,
    });
  };

  const handleClearSearch = () => {
    setSearchInput("");
    pushWithParams({ search: null, page: null });
  };

  const goToPage = (page: number) => {
    pushWithParams({ page: page > 1 ? String(page) : null });
  };

  const handlePageSizeChange = (limit: number) => {
    pushWithParams({ limit: limit === 20 ? "20" : null, page: null });
  };

  return (
    <div className="frevia-landing flex flex-1 flex-col bg-[var(--lp-bg)] pb-[calc(5rem+env(safe-area-inset-bottom))] font-sans text-[var(--lp-fg)]">
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-10">
        {/* Breadcrumb */}
        <nav className="flex min-w-0 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
          <Link
            href={CATEGORY_BASE_PATH}
            className="transition-colors hover:text-[var(--lp-accent)]"
          >
            {t("allCategories")}
          </Link>
          <span className="opacity-40">/</span>
          <span className="truncate font-medium text-[var(--lp-fg)]">
            {jobCategory.name}
          </span>
        </nav>

        {/* Category Info Card */}
        <section className="mt-4 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-3xl">
              <div className="flex flex-wrap items-center gap-3">
                <span className="v-chip v-chip--active">
                  <span className="v-chip__dot" />
                  {t("categoryBadge")}
                </span>
                <span className="mono-label tabular-nums">
                  {t("jobsCount", { count: jobCategory.jobCount })}
                </span>
              </div>

              <h1 className="display-head mt-3 text-2xl sm:text-3xl">
                {jobCategory.name}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[var(--lp-fg-muted)] sm:text-sm">
                {jobCategory.description || t("noDescription")}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-none border-[var(--lp-ring)] bg-transparent px-4 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg)] shadow-none hover:border-[var(--lp-accent)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-accent)]"
              >
                <Link href={CATEGORY_BASE_PATH}>
                  <ArrowLeft className="mr-1.5 size-3.5" />
                  <span>{t("backToCategories")}</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Search Jobs Inside Category */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-6 border-t border-[var(--lp-ring)] pt-5"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex flex-1 items-center">
                <Search className="pointer-events-none absolute left-3 size-4 text-[var(--lp-fg-muted)]" />
                <input
                  type="text"
                  value={searchInput}
                  maxLength={100}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder={t("detailSearchPlaceholder")}
                  className="h-10 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] pr-8 pl-9 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none sm:text-sm"
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-2.5 flex size-5 cursor-pointer items-center justify-center text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                    title={t("clearSearch")}
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="h-10 shrink-0 cursor-pointer rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent)] px-5 font-mono text-xs uppercase tracking-[0.08em] text-white shadow-none hover:bg-[var(--lp-hero-cta-hover)]"
              >
                {isPending ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Search className="mr-1.5 size-3.5" />
                )}
                <span>{t("searchButton")}</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Jobs Section */}
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-ring)] pb-3">
            <h2 className="text-base font-medium tracking-[-0.02em] text-[var(--lp-fg)] sm:text-lg">
              {t("detailJobsTitle")}
            </h2>
            <span className="mono-label tabular-nums">
              {t("jobsCount", { count: pagination.total })}
            </span>
          </div>

          {isPending ? (
            <JobCardListSkeleton />
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center font-sans">
              <div className="mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                <SearchX className="size-5" />
              </div>
              <p className="text-base font-medium text-[var(--lp-fg)]">
                {initialSearch
                  ? t("detailSearchEmptyTitle")
                  : t("detailEmptyTitle")}
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                {initialSearch
                  ? t("detailSearchEmptyDescription")
                  : t("detailEmptyDescription")}
              </p>
              {initialSearch ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearSearch}
                  className="mt-5 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                >
                  {t("clearSearch")}
                </Button>
              ) : (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="mt-5 h-9 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                >
                  <Link href={FIND_WORK_PATH}>{t("browseAllJobs")}</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {jobs.map((job, index) => (
                <JobCard
                  key={job.id}
                  job={job}
                  index={index}
                  jobBaseUrl={JOB_BASE_URL}
                  filterBasePath={FIND_WORK_PATH}
                  variant="editorial"
                />
              ))}
            </div>
          )}

          <JobPagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            totalResults={pagination.total}
            pageSize={pagination.limit}
            onPageChange={goToPage}
            onPageSizeChange={handlePageSizeChange}
            isLoading={isPending}
          />
        </section>
      </div>
    </div>
  );
}
