"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@repo/ui/components/shadcn/pagination";
import type {
  JobCategoryBrowseItemType,
  ViewListJobResponseType,
} from "@shared/types";
import { ArrowUpRight, Briefcase, Filter, Search, X } from "lucide-react";
import { JobCard } from "../(freelancer)/_components/job-card";
import "../components/home-landing.css";

type FindWorkGuestViewProps = {
  initialData: ViewListJobResponseType | null;
  categories: JobCategoryBrowseItemType[];
  currentKeyword: string;
  currentCategory: string;
  currentBudget: string;
  currentSort: string;
  currentPage: number;
};

export function FindWorkGuestView({
  initialData,
  categories,
  currentKeyword,
  currentCategory,
  currentBudget,
  currentSort,
  currentPage,
}: FindWorkGuestViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const t = useTranslations("findWork");

  const [search, setSearch] = useState(currentKeyword);
  const [selectedCategory, setSelectedCategory] = useState(currentCategory);
  const [selectedBudget, setSelectedBudget] = useState(currentBudget);
  const [selectedSort, setSelectedSort] = useState(currentSort);

  const jobs = initialData?.data ?? [];
  const pagination = initialData?.pagination;
  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 1;

  const handleFilter = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (val) {
        params.set(key, val);
      } else {
        params.delete(key);
      }
    });
    params.set("page", "1");

    startTransition(() => {
      router.push(`/job?${params.toString()}`);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleFilter({
      keyword: search.trim(),
      category: selectedCategory,
      budget: selectedBudget,
      sort: selectedSort,
    });
  };

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(page));
    startTransition(() => {
      router.push(`/job?${params.toString()}`);
    });
  };

  const handleGuestBookmark = () => {
    const currentPath =
      typeof window !== "undefined"
        ? window.location.pathname + window.location.search
        : "/job";
    router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
  };

  const resetAllFilters = () => {
    setSearch("");
    setSelectedCategory("");
    setSelectedBudget("");
    router.push("/job");
  };

  const activeCategoryObj = categories.find((c) => c.slug === currentCategory);
  const sortedCategories = [...categories]
    .sort((a, b) => b.jobCount - a.jobCount)
    .slice(0, 8);

  return (
    <div className="frevia-landing flex min-h-dvh flex-col bg-[var(--lp-bg)] text-[var(--lp-fg)]">
      <Header role="GUEST" variant="landing" />

      <main className="flex-1">
        {/* ── Search & Filter Toolbar ── */}
        <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-[var(--lp-gutter)]">
            <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-3 sm:p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
                    <input
                      type="text"
                      placeholder={t("searchPlaceholderGuest")}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-11 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] pl-10 pr-4 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none sm:text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent)] px-6 font-mono text-xs uppercase tracking-[0.08em] text-white transition-colors hover:bg-[var(--lp-hero-cta-hover)]"
                  >
                    <span>{t("findWorkBtn")}</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </button>

                  <span className="mono-label whitespace-nowrap pl-1 tabular-nums">
                    {t("showingJobsCount", { count: total })}
                  </span>
                </form>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  <select
                    value={selectedCategory}
                    onChange={(e) => {
                      setSelectedCategory(e.target.value);
                      handleFilter({ category: e.target.value });
                    }}
                    aria-label={t("allCategories")}
                    className="h-11 cursor-pointer rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3 text-xs font-medium text-[var(--lp-fg)] focus:border-[var(--lp-accent)] focus:outline-none"
                  >
                    <option value="">{t("allCategories")}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.name} ({cat.jobCount})
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedBudget}
                    onChange={(e) => {
                      setSelectedBudget(e.target.value);
                      handleFilter({ budget: e.target.value });
                    }}
                    aria-label={t("allBudgets")}
                    className="h-11 cursor-pointer rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3 text-xs font-medium text-[var(--lp-fg)] focus:border-[var(--lp-accent)] focus:outline-none"
                  >
                    <option value="">{t("allBudgets")}</option>
                    <option value="under-500">{t("under500")}</option>
                    <option value="500-1000">{t("500to1000")}</option>
                    <option value="1000-5000">{t("1000to5000")}</option>
                    <option value="5000-plus">{t("over5000")}</option>
                  </select>

                  <select
                    value={selectedSort}
                    onChange={(e) => {
                      setSelectedSort(e.target.value);
                      handleFilter({ sort: e.target.value });
                    }}
                    aria-label={t("sortByLabel")}
                    className="h-11 cursor-pointer rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3 text-xs font-medium text-[var(--lp-fg)] focus:border-[var(--lp-accent)] focus:outline-none"
                  >
                    <option value="newest">{t("newest")}</option>
                    <option value="oldest">{t("oldest")}</option>
                    <option value="budget-high">{t("budgetHigh")}</option>
                    <option value="budget-low">{t("budgetLow")}</option>
                  </select>
                </div>
              </div>

              {(currentCategory || currentKeyword || currentBudget) && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--lp-ring)] pt-3">
                  <span className="mono-label">{t("filterBy")}</span>
                  {currentCategory && (
                    <span className="inline-flex items-center gap-2 border border-[var(--lp-accent)] bg-[var(--lp-accent-glow)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-accent)]">
                      <Filter className="size-3 shrink-0" />
                      {activeCategoryObj?.name || currentCategory}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory("");
                          handleFilter({ category: "" });
                        }}
                        className="ml-0.5 cursor-pointer hover:opacity-70"
                        aria-label={t("clearAllFilters")}
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  )}
                  {currentKeyword && (
                    <span className="inline-flex items-center gap-2 border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5 font-mono text-[11px] text-[var(--lp-fg)]">
                      &quot;{currentKeyword}&quot;
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          handleFilter({ keyword: "" });
                        }}
                        className="ml-0.5 cursor-pointer hover:opacity-70"
                        aria-label={t("clearAllFilters")}
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  )}
                  {currentBudget && (
                    <span className="inline-flex items-center gap-2 border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5 font-mono text-[11px] text-[var(--lp-fg)]">
                      {currentBudget}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBudget("");
                          handleFilter({ budget: "" });
                        }}
                        className="ml-0.5 cursor-pointer hover:opacity-70"
                        aria-label={t("clearAllFilters")}
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="ml-auto cursor-pointer font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-accent)]"
                  >
                    {t("clearAllFilters")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ── Main Content Grid ── */}
        <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-[var(--lp-gutter)] lg:py-12">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left: Job Feed */}
            <div className="lg:col-span-8">
              {jobs.length === 0 ? (
                <div className="border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
                  <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                    <Briefcase className="size-5" />
                  </div>
                  <h3 className="text-base font-medium text-[var(--lp-fg)]">
                    {t("emptyTitle")}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--lp-fg-muted)]">
                    {t("emptyDescription")}
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 py-2 font-mono text-xs uppercase tracking-[0.06em] text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                  >
                    {t("clearAllFilters")}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {jobs.map((job, idx) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      index={idx}
                      jobBaseUrl="/job"
                      filterBasePath="/job"
                      canBookmark={true}
                      onToggleBookmark={handleGuestBookmark}
                      showApplyButton={true}
                      variant="editorial"
                    />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 ? (
                <div className="mt-8 border-t border-[var(--lp-ring)] pt-6">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (currentPage > 1)
                              handlePageChange(currentPage - 1);
                          }}
                          className={
                            currentPage <= 1
                              ? "pointer-events-none rounded-none opacity-40"
                              : "cursor-pointer rounded-none"
                          }
                        />
                      </PaginationItem>
                      {Array.from({ length: totalPages }).map((_, idx) => {
                        const pageNum = idx + 1;
                        if (
                          pageNum === 1 ||
                          pageNum === totalPages ||
                          (pageNum >= currentPage - 1 &&
                            pageNum <= currentPage + 1)
                        ) {
                          return (
                            <PaginationItem key={pageNum}>
                              <PaginationLink
                                href="#"
                                isActive={pageNum === currentPage}
                                onClick={(e) => {
                                  e.preventDefault();
                                  handlePageChange(pageNum);
                                }}
                                className="cursor-pointer rounded-none font-mono"
                              >
                                {pageNum}
                              </PaginationLink>
                            </PaginationItem>
                          );
                        }
                        return null;
                      })}
                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (currentPage < totalPages)
                              handlePageChange(currentPage + 1);
                          }}
                          className={
                            currentPage >= totalPages
                              ? "pointer-events-none rounded-none opacity-40"
                              : "cursor-pointer rounded-none"
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              ) : null}
            </div>

            {/* Right: Architectural Sidebar */}
            <aside className="space-y-6 lg:col-span-4">
              {/* Freelancer CTA Panel */}
              <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-6">
                <span className="mono-label text-[var(--lp-accent)]">
                  {t("forFreelancers")}
                </span>
                <h2 className="mt-2 text-lg font-medium tracking-[-0.02em] text-[var(--lp-fg)]">
                  {t("wantToApply")}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--lp-fg-muted)]">
                  {t("wantToApplyDesc")}
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <Link
                    href="/register?role=freelancer"
                    className="btn-primary-themed w-full justify-between"
                  >
                    <span>{t("registerFreelancer")}</span>
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login?redirect=/job"
                    className="inline-flex items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 py-2.5 text-xs font-medium text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                  >
                    {t("alreadyHaveAccount")}
                  </Link>
                </div>
              </div>

              {/* Job Categories Index */}
              {sortedCategories.length > 0 && (
                <div className="border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
                  <div className="flex items-center justify-between border-b border-[var(--lp-ring)] px-5 py-4">
                    <span className="mono-label">{t("jobCategoriesTitle")}</span>
                    <span className="mono-label tabular-nums">
                      {categories.length}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--lp-ring)]">
                    {sortedCategories.map((cat) => {
                      const isActive = currentCategory === cat.slug;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            const next = isActive ? "" : cat.slug;
                            setSelectedCategory(next);
                            handleFilter({ category: next });
                          }}
                          className={`group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3 text-left transition-colors ${
                            isActive
                              ? "bg-[var(--lp-accent-glow)] text-[var(--lp-accent)]"
                              : "hover:bg-[var(--lp-surface)]"
                          }`}
                        >
                          <span className="truncate text-xs font-medium text-[var(--lp-fg)] group-hover:text-[var(--lp-accent)]">
                            {cat.name}
                          </span>
                          <span className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                            <span>{cat.jobCount}</span>
                            <ArrowUpRight className="size-3 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--lp-accent)]" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </section>
      </main>

      <Footer variant="landing" />
    </div>
  );
}
