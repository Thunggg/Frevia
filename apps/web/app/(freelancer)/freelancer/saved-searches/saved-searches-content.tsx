"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "@/components/icons";

import savedSearchApiRequest from "@/apiRequests/saved-search";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import {
  BUDGET_KEYS,
  TIME_KEYS,
  translateFilterOption,
} from "@/lib/search-filter-labels";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Input } from "@repo/ui/components/shadcn/input";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import type { SavedSearchType } from "@shared/types";

import { SavedSearchDetailDialog } from "./saved-search-detail-dialog";
import "@/app/components/home-landing.css";

type SavedSearchesContentProps = {
  savedSearches: SavedSearchType[];
  embedded?: boolean;
  basePath?: string;
};

const PAGE_SIZE_OPTIONS = [6, 9, 12, 24];

function toFindWorkHref(
  searchParams: SavedSearchType["searchParams"],
  baseUrl = "/freelancer/search/jobs",
) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      params.set(key, String(value));
    }
  }

  const query = params.toString();
  return query ? `${baseUrl}?${query}` : baseUrl;
}

export function SavedSearchesContent({
  savedSearches: initialSavedSearches,
  embedded = false,
}: SavedSearchesContentProps) {
  const t = useTranslations("savedSearches");
  const tFindWork = useTranslations("findWork");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const { can } = useActionPermission();
  const canViewSavedSearches = can("GET", "/api/saved-searches");
  const canViewSavedSearchDetail = can("GET", "/api/saved-searches/:id");
  const canDeleteSavedSearch = can("DELETE", "/api/saved-searches/:id");

  const [items, setItems] = useState<SavedSearchType[]>(initialSavedSearches);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete & Detail Dialog State
  const [deletingItem, setDeletingItem] = useState<SavedSearchType | null>(null);
  const [viewingItem, setViewingItem] = useState<SavedSearchType | null>(null);

  const filterSummary = (searchParams: SavedSearchType["searchParams"]) => {
    const labels: string[] = [];
    const keyword = (searchParams.q || searchParams.keyword) as
      | string
      | undefined;
    const budget = searchParams.budget as string | undefined;
    const time = searchParams.time as string | undefined;
    const skill = searchParams.skill as string | undefined;

    if (typeof keyword === "string" && keyword.trim())
      labels.push(keyword.trim());
    if (typeof budget === "string" && budget !== "all")
      labels.push(translateFilterOption(tFindWork, BUDGET_KEYS, budget));
    if (typeof time === "string" && time !== "all")
      labels.push(translateFilterOption(tFindWork, TIME_KEYS, time));
    if (typeof skill === "string" && skill.trim()) labels.push(skill.trim());

    return labels.length ? labels : [t("allOpenProjects")];
  };

  const formatDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const findWorkBaseUrl = "/freelancer/search/jobs";

  // Filter & Sort
  const filteredItems = useMemo(() => {
    let result = [...items];
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      result = result.filter((item) =>
        item.name.toLowerCase().includes(query),
      );
    }
    result.sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortOrder === "asc" ? timeA - timeB : timeB - timeA;
    });
    return result;
  }, [items, searchQuery, sortOrder]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (validCurrentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, validCurrentPage, pageSize]);

  // Delete Handler
  const handleDeleteConfirm = async () => {
    if (!deletingItem || !canDeleteSavedSearch) return;
    const targetId = deletingItem.id;
    const previousItems = [...items];

    // Optimistic Update
    setItems((prev) => prev.filter((it) => it.id !== targetId));
    setIsSubmitting(true);

    try {
      await savedSearchApiRequest.delete(targetId);
      toastSuccess({ message: t("deleted") });
      setDeletingItem(null);
    } catch {
      // Rollback on failure
      setItems(previousItems);
      toastError({ message: t("deleteFailed") });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`frevia-landing flex flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)] ${
        embedded ? "min-h-0 flex-1" : "min-h-dvh"
      }`}
    >
      {!embedded && <Header role="FREELANCER" variant="landing" />}

      <main className="flex-1">
        {/* Banner Section */}
        <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
            {!embedded && (
              <nav className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                <Link
                  href="/"
                  className="transition-colors hover:text-[var(--lp-accent)]"
                >
                  {tCommon("home")}
                </Link>
                <span className="opacity-40">/</span>
                <span className="font-medium text-[var(--lp-fg)]">
                  {t("breadcrumb")}
                </span>
              </nav>
            )}
            <div
              className={`${
                !embedded ? "mt-4" : ""
              } flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between`}
            >
              <div>
                <h1 className="display-head flex items-center gap-2.5 text-2xl sm:text-3xl">
                  <BookmarkCheck className="size-6 text-[var(--lp-accent)]" />
                  {t("title")}
                </h1>
                <p className="mt-1.5 text-xs font-normal text-[var(--lp-fg-muted)] sm:text-sm">
                  {t("subtitle")}
                </p>
              </div>
              {canViewSavedSearches && (
                <div className="flex items-center gap-2.5">
                  <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[var(--lp-fg)]">
                    {items.length}/30
                  </span>
                  <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                    {t("count", { count: items.length })}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Content Section */}
        <section className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
          {items.length > 0 && (
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              {/* Search by Name */}
              <div className="relative max-w-md flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
                <Input
                  type="text"
                  placeholder={t("searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] pr-9 pl-10 text-sm shadow-none focus-visible:border-[var(--lp-accent)] focus-visible:ring-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                    }}
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                    aria-label="Clear search"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Controls: Sort & Page Size */}
              <div className="flex flex-wrap items-center gap-3">
                {/* Sort toggle */}
                <div className="flex items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-3 py-1.5 font-mono text-[11px] text-[var(--lp-fg-muted)]">
                  <ArrowUpDown className="size-3.5 text-[var(--lp-accent)]" />
                  <span className="uppercase">{t("sortBy")}:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSortOrder(sortOrder === "desc" ? "asc" : "desc");
                      setCurrentPage(1);
                    }}
                    className="cursor-pointer font-semibold uppercase text-[var(--lp-accent)] hover:underline"
                  >
                    {sortOrder === "desc" ? t("sortNewest") : t("sortOldest")}
                  </button>
                </div>

                {/* Page Size selector */}
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--lp-fg-muted)]">
                  <span className="uppercase">{t("perPage")}:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="h-8 cursor-pointer rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-2 font-mono text-xs font-medium text-[var(--lp-fg)] focus:border-[var(--lp-accent)] focus:outline-none"
                  >
                    {PAGE_SIZE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {!canViewSavedSearches ? (
            <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                <BookmarkCheck className="size-6" />
              </div>
              <h2 className="text-lg font-medium text-[var(--lp-fg)]">
                {t("emptyTitle")}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--lp-fg-muted)]">
                {t("emptyHint")}
              </p>
            </div>
          ) : items.length === 0 ? (
            /* Empty State: No saved searches */
            <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-accent)]/25 bg-[var(--lp-accent-glow)] text-[var(--lp-accent)]">
                <BookmarkCheck className="size-6" />
              </div>
              <h2 className="text-lg font-medium text-[var(--lp-fg)]">
                {t("emptyTitle")}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--lp-fg-muted)]">
                {t("emptyHint")}
              </p>
              <Button
                asChild
                className="mt-6 h-10 rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-5 text-xs font-medium text-[var(--lp-inv-fg)] shadow-none hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
              >
                <Link href={findWorkBaseUrl}>{t("findWork")}</Link>
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            /* Empty State: Search yielded no results */
            <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-12 text-center">
              <div className="mx-auto mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                <Search className="size-5" />
              </div>
              <h3 className="text-base font-medium text-[var(--lp-fg)]">
                {t("noResults")}
              </h3>
              <p className="mt-1 text-xs text-[var(--lp-fg-muted)]">
                &ldquo;{searchQuery}&rdquo;
              </p>
              <Button
                variant="outline"
                className="mt-4 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-xs uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
              >
                {t("clearSearch")}
              </Button>
            </div>
          ) : (
            /* Cards Grid */
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paginatedItems.map((savedSearch) => {
                  const filters = filterSummary(savedSearch.searchParams);
                  return (
                    <article
                      key={savedSearch.id}
                      className="group flex min-h-56 flex-col rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 transition-colors duration-150 hover:border-[var(--lp-accent)] hover:bg-[var(--lp-bg)]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-none border border-[var(--lp-accent)]/25 bg-[var(--lp-accent-glow)] text-[var(--lp-accent)]">
                          <SlidersHorizontal className="size-4.5" />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="mr-1 font-mono text-[10.5px] text-[var(--lp-fg-muted)]">
                            {t("savedAt", {
                              date: formatDate(savedSearch.createdAt),
                            })}
                          </span>
                          {canDeleteSavedSearch && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 cursor-pointer rounded-none text-[var(--lp-error)]/75 hover:bg-[var(--lp-error)]/10 hover:text-[var(--lp-error)]"
                              aria-label={t("deleteAria", { name: savedSearch.name })}
                              onClick={() => setDeletingItem(savedSearch)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <h2 className="mt-4 line-clamp-2 text-base font-medium tracking-[-0.01em] text-[var(--lp-fg)]">
                        {savedSearch.name}
                      </h2>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {filters.map((filter) => (
                          <Badge
                            key={filter}
                            variant="secondary"
                            className="max-w-full truncate rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono text-[10.5px] font-normal text-[var(--lp-fg-sub)]"
                          >
                            {filter}
                          </Badge>
                        ))}
                      </div>

                      <div className="mt-auto flex flex-col gap-2 pt-5">
                        <Button
                          asChild
                          className="h-9 w-full rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] text-xs font-medium text-[var(--lp-inv-fg)] shadow-none hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
                        >
                          <Link
                            href={toFindWorkHref(
                              savedSearch.searchParams,
                              findWorkBaseUrl,
                            )}
                          >
                            <Search className="mr-1.5 size-3.5" />
                            {t("viewMatchingJobs")}
                          </Link>
                        </Button>
                        {canViewSavedSearchDetail && (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-8 w-full cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent text-xs text-[var(--lp-fg-sub)] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                            onClick={() => setViewingItem(savedSearch)}
                          >
                            {t("viewDetails")}
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination bar */}
              {totalPages > 1 && (
                <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-[var(--lp-ring)] pt-6 sm:flex-row">
                  <p className="font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
                    {t("pageOf", { current: validCurrentPage, total: totalPages })} (
                    {filteredItems.length} {t("count", { count: filteredItems.length })})
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 cursor-pointer gap-1 rounded-none border-[var(--lp-ring)] bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                      disabled={validCurrentPage <= 1}
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    >
                      <ChevronLeft className="size-3.5" />
                      {t("paginationPrev")}
                    </Button>
                    <span className="px-2 font-mono text-xs font-semibold tabular-nums text-[var(--lp-fg)]">
                      {validCurrentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 cursor-pointer gap-1 rounded-none border-[var(--lp-ring)] bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                      disabled={validCurrentPage >= totalPages}
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                      }
                    >
                      {t("paginationNext")}
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Detail Popup Dialog */}
      <SavedSearchDetailDialog
        savedSearch={viewingItem}
        open={Boolean(viewingItem)}
        onOpenChange={(nextOpen) => !nextOpen && setViewingItem(null)}
      />

      {/* Delete Confirmation Dialog */}
      {deletingItem && (
        <Dialog open onOpenChange={(open) => !open && setDeletingItem(null)}>
          <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-xl sm:max-w-sm dark:border-white/12 dark:bg-[#121416]">
            <DialogHeader>
              <DialogTitle className="text-lg font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("deleteTitle")}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("deleteHint", { name: deletingItem.name })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-4 flex gap-2">
              <Button
                variant="outline"
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 text-xs shadow-none dark:border-white/15"
                disabled={isSubmitting}
                onClick={() => setDeletingItem(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                variant="destructive"
                className="h-9 cursor-pointer rounded-none bg-[#e7000b] text-xs font-medium text-white shadow-none hover:bg-[#c80009]"
                disabled={isSubmitting}
                onClick={handleDeleteConfirm}
              >
                {isSubmitting ? t("deleting") : t("delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {!embedded && <Footer variant="landing" />}
    </div>
  );
}
