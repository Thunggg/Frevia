"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent, type MouseEvent } from "react";
import {
  ArrowLeft,
  Search,
  SearchX,
  X,
} from "@/components/icons";
import jobApiRequest from "@/apiRequests/job";
import savedSearchApiRequest from "@/apiRequests/saved-search";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import type {
  GetMeResType,
  JobCategoryBrowseItemType,
  JobType,
  SavedSearchType,
  ViewJobDetailResType,
  ViewListJobResponseType,
} from "@shared/types";
import { getBookmarkErrorMessage } from "@/lib/utils";
import { useActionPermission } from "@/hooks/use-action-permission";
import { JobCardListSkeleton } from "../../../_components/freelancer-browse-skeletons";
import { JobCard } from "../../../_components/job-card";
import { JobPagination } from "../../../_components/job-pagination";
import { SearchFiltersSidebar } from "../../../_components/search-filters-sidebar";
import "@/app/components/home-landing.css";
import {
  SaveSearchModal,
  SavedSearchesDialog,
} from "../../saved-searches/save-search-dialog";

type SearchJobsContentProps = {
  user: GetMeResType | null;
  initialJobs: JobType[];
  initialPagination: ViewListJobResponseType["pagination"];
  initialCategories: JobCategoryBrowseItemType[];
  initialBookmarkedSlugs: string[];
  initialBookmarkedJobs: ViewJobDetailResType[];
  initialSavedSearches: SavedSearchType[];
  initialQ?: string;
  initialCategory?: string;
  initialBudget?: string;
  initialBudgetMin?: string;
  initialBudgetMax?: string;
  initialTime?: string;
  initialHiringType?: string;
  initialSkill?: string;
  initialSort?: string;
};

export function SearchJobsContent({
  user,
  initialJobs,
  initialPagination,
  initialCategories,
  initialBookmarkedSlugs = [],
  initialBookmarkedJobs = [],
  initialSavedSearches = [],
  initialQ = "",
  initialCategory = "all",
  initialBudget = "all",
  initialBudgetMin = "",
  initialBudgetMax = "",
  initialTime = "all",
  initialHiringType = "all",
  initialSkill = "",
  initialSort = "newest",
}: SearchJobsContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("findWork");
  const tBookmark = useTranslations("bookmark");
  const { can } = useActionPermission();
  const canViewSavedSearches = can("GET", "/api/saved-searches");
  const canCreateSavedSearch = can("POST", "/api/saved-searches");
  const [isPending, startTransition] = useTransition();

  const SORT_OPTIONS = [
    { value: "newest", label: t("sort.newest") },
    { value: "oldest", label: t("sort.oldest") },
    { value: "budget-high", label: t("sort.budgetHigh") },
    { value: "budget-low", label: t("sort.budgetLow") },
    { value: "title-asc", label: t("sort.titleAsc") },
    { value: "title-desc", label: t("sort.titleDesc") },
  ];

  const [searchInput, setSearchInput] = useState(initialQ);

  useEffect(() => {
    setSearchInput(initialQ);
  }, [initialQ]);

  const [bookmarkedSlugs, setBookmarkedSlugs] = useState(
    () => new Set(initialBookmarkedSlugs),
  );
  const [, setBookmarkedJobs] = useState<ViewJobDetailResType[]>(
    () => initialBookmarkedJobs ?? [],
  );
  const [pendingBookmarkSlug, setPendingBookmarkSlug] = useState<string | null>(
    null,
  );
  const [savedSearches, setSavedSearches] = useState<SavedSearchType[]>(
    () => initialSavedSearches ?? [],
  );
  const [savedSearchesDialogOpen, setSavedSearchesDialogOpen] = useState(false);

  // Optimistic category filter state for zero latency UI
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);

  useEffect(() => {
    setCategoryFilter(initialCategory);
  }, [initialCategory]);

  const canBookmark = Boolean(user);

  const updateFilters = (
    updates: Record<string, string | number | null | undefined>,
  ) => {
    const params = new URLSearchParams(searchParams.toString());

    if ("q" in updates) {
      params.delete("keyword");
    }

    if ("category" in updates) {
      setCategoryFilter(updates.category ? String(updates.category) : "all");
    }

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === undefined || value === "" || value === "all") {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    }

    if (!("page" in updates)) {
      params.set("page", "1");
    }

    const query = params.toString();
    startTransition(() => {
      router.push(query ? `/freelancer/search/jobs?${query}` : "/freelancer/search/jobs");
    });
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateFilters({ q: searchInput.trim() || null });
  };

  const handleClearSearch = () => {
    setSearchInput("");
    updateFilters({ q: null, keyword: null });
  };

  const handleSortChange = (newSort: string) => {
    updateFilters({ sort: newSort });
  };

  const handlePageChange = (newPage: number) => {
    updateFilters({ page: String(newPage) });
  };

  const handlePageSizeChange = (newLimit: number) => {
    updateFilters({ limit: String(newLimit), page: "1" });
  };

  const handleClearAllFilters = () => {
    setSearchInput("");
    setCategoryFilter("all");
    startTransition(() => {
      router.push("/freelancer/search/jobs");
    });
  };

  const toggleBookmark = async (slug: string, event?: MouseEvent) => {
    event?.preventDefault();
    event?.stopPropagation();

    if (!canBookmark) return;

    const isBookmarked = bookmarkedSlugs.has(slug);
    setPendingBookmarkSlug(slug);

    try {
      if (isBookmarked) {
        await jobApiRequest.removeBookmark(slug);
        setBookmarkedSlugs((current) => {
          const next = new Set(current);
          next.delete(slug);
          return next;
        });
        setBookmarkedJobs((current) =>
          current.filter((item) => item.slug !== slug),
        );
        toastSuccess({ message: tBookmark("removed") });
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("frevia:bookmark-updated", {
              detail: { slug, isBookmarked: false },
            }),
          );
        }
      } else {
        await jobApiRequest.bookmarkJob(slug);
        setBookmarkedSlugs((current) => new Set(current).add(slug));
        const addedJob = initialJobs.find((j) => j.slug === slug);
        if (addedJob) {
          setBookmarkedJobs((current) => [
            addedJob as unknown as ViewJobDetailResType,
            ...current,
          ]);
        }
        toastSuccess({ message: tBookmark("added") });
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("frevia:bookmark-updated", {
              detail: { slug, isBookmarked: true },
            }),
          );
        }
      }
    } catch (error) {
      toastError({
        message: getBookmarkErrorMessage(error, tBookmark, isBookmarked),
      });
    } finally {
      setPendingBookmarkSlug(null);
    }
  };

  const handleApplySavedSearch = (savedSearch: SavedSearchType) => {
    const nextParams = new URLSearchParams();
    const sp = (savedSearch.searchParams ?? {}) as Record<string, unknown>;

    if (sp.q || sp.keyword) {
      nextParams.set("q", String(sp.q || sp.keyword));
      setSearchInput(String(sp.q || sp.keyword));
    }
    if (sp.category) nextParams.set("category", String(sp.category));
    if (sp.budget) nextParams.set("budget", String(sp.budget));
    if (sp.budgetMin) nextParams.set("budgetMin", String(sp.budgetMin));
    if (sp.budgetMax) nextParams.set("budgetMax", String(sp.budgetMax));
    if (sp.time) nextParams.set("time", String(sp.time));
    if (sp.hiringType) nextParams.set("hiringType", String(sp.hiringType));
    if (sp.skill) nextParams.set("skill", String(sp.skill));
    if (sp.sort) nextParams.set("sort", String(sp.sort));

    const qs = nextParams.toString();
    startTransition(() => {
      router.push(qs ? `/freelancer/search/jobs?${qs}` : "/freelancer/search/jobs");
    });
  };

  const selectedCategorySlugs =
    categoryFilter && categoryFilter !== "all"
      ? categoryFilter.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

  const selectedSkills = initialSkill
    ? initialSkill.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] text-[var(--lp-fg)]">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-8 lg:px-10">
      {/* 1. Header with Breadcrumb & Search Input */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
          <Link
            href="/freelancer/find-work/best-matches"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--lp-fg)]"
          >
            <ArrowLeft className="size-3.5" />
            <span>{t("searchPage.breadcrumbHome")}</span>
          </Link>
          <span>/</span>
          <span className="font-semibold text-[var(--lp-fg)]">
            {t("searchPage.breadcrumbSearch")}
          </span>
        </div>

        {/* Big Search Form */}
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-4 size-4 text-[var(--lp-fg-muted)]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("searchPage.searchPlaceholder")}
              className="h-12 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] pl-11 pr-32 text-sm font-medium text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] outline-none transition-colors focus:border-[var(--lp-accent)] sm:text-base"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-24 cursor-pointer p-1 text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-fg)]"
                title={t("searchPage.clearSearch")}
              >
                <X className="size-4" />
              </button>
            )}
            <button
              type="submit"
              className="btn-primary-themed absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-none px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] transition-colors"
            >
              {t("searchPage.search")}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Top Toolbar Bar (Save Search & Sort by) */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--lp-ring)] pb-4 pt-1 sm:flex-row sm:items-center">
        {/* Left: Save search and saved searches (Upwork style) */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
          {canCreateSavedSearch && (
            <SaveSearchModal
              searchParams={Object.fromEntries(searchParams.entries())}
              savedSearches={savedSearches}
              categories={initialCategories}
              onSaved={(savedItem) => {
                if (savedItem) {
                  setSavedSearches((prev) => {
                    const idx = prev.findIndex((s) => s.id === savedItem.id);
                    if (idx >= 0) {
                      const next = [...prev];
                      next[idx] = savedItem;
                      return next;
                    }
                    return [savedItem, ...prev];
                  });
                }
                if (!canViewSavedSearches) return;
                void savedSearchApiRequest
                  .getSavedSearches()
                  .then((res: { data?: SavedSearchType[] }) =>
                    setSavedSearches(res.data ?? []),
                  );
              }}
              onOpenSavedSearches={() => setSavedSearchesDialogOpen(true)}
            />
          )}
          {canViewSavedSearches && (
            <SavedSearchesDialog
              savedSearches={savedSearches}
              currentSearchParams={Object.fromEntries(searchParams.entries())}
              categories={initialCategories}
              onApply={handleApplySavedSearch}
              onChanged={(updatedItem) => {
                if (updatedItem) {
                  setSavedSearches((prev) => {
                    const idx = prev.findIndex((s) => s.id === updatedItem.id);
                    if (idx >= 0) {
                      const next = [...prev];
                      next[idx] = updatedItem;
                      return next;
                    }
                    return [updatedItem, ...prev];
                  });
                }
                void savedSearchApiRequest
                  .getSavedSearches()
                  .then((res: { data?: SavedSearchType[] }) =>
                    setSavedSearches(res.data ?? []),
                  );
              }}
              open={savedSearchesDialogOpen}
              onOpenChange={setSavedSearchesDialogOpen}
            />
          )}
        </div>

        {/* Right: Results count & Sort by */}
        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
            {t("searchPage.totalJobs", { count: initialPagination.total })}
          </span>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] md:inline">
              {t("searchPage.sortBy")}
            </span>
            <Select value={initialSort} onValueChange={handleSortChange}>
              <SelectTrigger className="h-9 w-44 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] font-mono text-xs uppercase tracking-[0.04em] text-[var(--lp-fg)]">
                <SelectValue placeholder={t("searchPage.sortBy")} />
              </SelectTrigger>
              <SelectContent className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-1 text-[var(--lp-fg)] shadow-none">
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    className="cursor-pointer rounded-none font-mono text-xs uppercase tracking-[0.04em]"
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* 3. Main Content: Filter Sidebar on Left, Job List on Right */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column: Filter Sidebar */}
        <SearchFiltersSidebar
          categories={initialCategories}
          selectedCategory={categoryFilter}
          selectedBudget={initialBudget}
          selectedBudgetMin={initialBudgetMin}
          selectedBudgetMax={initialBudgetMax}
          selectedTime={initialTime}
          selectedHiringType={initialHiringType}
          selectedSkill={initialSkill}
          onFilterChange={(key: string, val: string | null) => updateFilters({ [key]: val })}
          onFiltersChange={updateFilters}
          onClearFilters={handleClearAllFilters}
        />

        {/* Right Column: Search Results */}
        <main className="flex-1 min-w-0 w-full space-y-4">
          {/* Active Filter Badges */}
          {(initialQ ||
            selectedCategorySlugs.length > 0 ||
            (initialBudget && initialBudget !== "all") ||
            initialBudgetMin ||
            initialBudgetMax ||
            (initialTime && initialTime !== "all") ||
            (initialHiringType && initialHiringType !== "all") ||
            selectedSkills.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 pb-2">
              <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                {t("filters")}:
              </span>
              {initialQ && (
                <span className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent-soft)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--lp-accent)]">
                  {t("chip.search", { value: initialQ })}
                  <button
                    type="button"
                    onClick={() => updateFilters({ q: null, keyword: null })}
                    className="cursor-pointer transition-opacity hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {selectedCategorySlugs.map((slug) => {
                const cat = initialCategories.find((c) => c.slug === slug);
                return (
                  <span
                    key={slug}
                    className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--lp-fg)]"
                  >
                    {t("chip.category", { value: cat?.name ?? slug })}
                    <button
                      type="button"
                      onClick={() => {
                        const next = selectedCategorySlugs.filter(
                          (s) => s !== slug,
                        );
                        updateFilters({
                          category: next.length > 0 ? next.join(",") : null,
                        });
                      }}
                      className="cursor-pointer transition-opacity hover:opacity-70"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                );
              })}
              {initialBudget && initialBudget !== "all" && (
                <span className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--lp-fg)]">
                  {initialBudget === "under-500"
                    ? t("modal.under500")
                    : initialBudget === "500-1000"
                      ? t("modal.500to1000")
                      : initialBudget === "1000-5000"
                        ? t("modal.1000to5000")
                        : initialBudget === "5000-plus"
                          ? t("modal.over5000")
                          : t("chip.budget", { value: initialBudget })}
                  <button
                    type="button"
                    onClick={() => updateFilters({ budget: null })}
                    className="cursor-pointer transition-opacity hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {(initialBudgetMin || initialBudgetMax) && (
                <span className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums text-[var(--lp-fg)]">
                  ${initialBudgetMin || 0} – ${initialBudgetMax || "∞"}
                  <button
                    type="button"
                    onClick={() =>
                      updateFilters({ budgetMin: null, budgetMax: null })
                    }
                    className="cursor-pointer transition-opacity hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {initialTime && initialTime !== "all" && (
                <span className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--lp-fg)]">
                  {initialTime === "today"
                    ? t("modal.today")
                    : initialTime === "last-3-days"
                      ? t("modal.last3Days")
                      : initialTime === "last-7-days"
                        ? t("modal.last7Days")
                        : initialTime === "last-30-days"
                          ? t("modal.last30Days")
                          : initialTime}
                  <button
                    type="button"
                    onClick={() => updateFilters({ time: null })}
                    className="cursor-pointer transition-opacity hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {initialHiringType && initialHiringType !== "all" && (
                <span className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--lp-fg)]">
                  {initialHiringType === "SINGLE"
                    ? t("modal.hiringTypeSingle")
                    : t("modal.hiringTypeMultiple")}
                  <button
                    type="button"
                    onClick={() => updateFilters({ hiringType: null })}
                    className="cursor-pointer transition-opacity hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {selectedSkills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent-soft)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--lp-accent)]"
                >
                  {t("chip.search", { value: sk })}
                  <button
                    type="button"
                    onClick={() => {
                      const next = selectedSkills.filter((s) => s !== sk);
                      updateFilters({
                        skill: next.length > 0 ? next.join(",") : null,
                      });
                    }}
                    className="cursor-pointer transition-opacity hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Job List / Loading / Empty */}
          {isPending ? (
            <JobCardListSkeleton />
          ) : initialJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
              <SearchX className="mb-3 size-11 text-[var(--lp-fg-muted)]" />
              <h3 className="text-base font-semibold tracking-tight text-[var(--lp-fg)]">
                {t("searchPage.noJobsTitle")}
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--lp-fg-sub)]">
                {t("searchPage.noJobsDesc")}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleClearAllFilters}
                className="mt-5 h-9 rounded-none border-[var(--lp-ring)] bg-transparent px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
              >
                {t("searchPage.clearAll")}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {initialJobs.map((job, index) => (
                <JobCard
                  key={job.id}
                  job={job}
                  index={index}
                  variant="editorial"
                  jobBaseUrl="/freelancer/jobs"
                  filterBasePath="/freelancer/search/jobs"
                  canBookmark={canBookmark}
                  isBookmarked={bookmarkedSlugs.has(job.slug)}
                  isBookmarkPending={pendingBookmarkSlug === job.slug}
                  onToggleBookmark={toggleBookmark}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!isPending && initialJobs.length > 0 && initialPagination.totalPages > 1 && (
            <JobPagination
              currentPage={initialPagination.page}
              totalPages={initialPagination.totalPages}
              totalResults={initialPagination.total}
              pageSize={initialPagination.limit}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              isLoading={isPending}
            />
          )}
        </main>
      </div>
      </div>
    </div>
  );
}
