"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Search,
  Trash2,
  X,
} from "@/components/icons";

import jobApiRequest from "@/apiRequests/job";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { getBookmarkErrorMessage } from "@/lib/utils";
import { useActionPermission } from "@/hooks/use-action-permission";
import type { ViewBookmarkedJobResponseType } from "@shared/types";
import "@/app/components/home-landing.css";

type BookmarksContentProps = {
  initialJobs: ViewBookmarkedJobResponseType["data"];
  pagination: ViewBookmarkedJobResponseType["pagination"];
  embedded?: boolean;
  basePath?: string;
  initialSearch?: string;
  initialStatus?: string;
  initialOrder?: "asc" | "desc";
  initialLimit?: number;
};

const JOB_STATUS_KEYS = [
  "DRAFT",
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
] as const;

const JOB_BUDGET_TYPE_KEYS = ["FIXED_PRICE"] as const;

const STATUS_FILTERS = [
  { key: "all", value: "all" },
  { key: "OPEN", value: "OPEN" },
  { key: "CLOSED", value: "CLOSED" },
  { key: "IN_PROGRESS", value: "IN_PROGRESS" },
  { key: "COMPLETED", value: "COMPLETED" },
] as const;

const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;

function getAvailability(job: ViewBookmarkedJobResponseType["data"][number]) {
  if (job.status !== "OPEN") {
    return { key: "closed", isExpiring: false, isClosed: true };
  }
  if (!job.expiryDate) return { key: "available", isExpiring: false, isClosed: false };
  const hoursUntilExpiry =
    (new Date(job.expiryDate).getTime() - Date.now()) / 3_600_000;
  if (hoursUntilExpiry <= 0) {
    return { key: "expired", isExpiring: false, isClosed: true };
  }
  return hoursUntilExpiry <= 24
    ? { key: "expiringSoon", isExpiring: true, isClosed: false }
    : { key: "available", isExpiring: false, isClosed: false };
}

export function BookmarksContent({
  initialJobs,
  pagination,
  embedded = false,
  basePath,
  initialSearch = "",
  initialStatus = "all",
  initialOrder = "desc",
  initialLimit = 10,
}: BookmarksContentProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("bookmarks");
  const tBookmark = useTranslations("bookmark");
  const tStatus = useTranslations("jobStatus");
  const tBudgetType = useTranslations("jobBudgetType");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const [jobs, setJobs] = useState(initialJobs);
  const [totalCount, setTotalCount] = useState(pagination.total);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(initialOrder);
  const [pageSize, setPageSize] = useState(initialLimit);
  const { can } = useActionPermission();
  const canViewBookmarks = can("GET", "/api/manage-jobs/bookmarks");
  const canRemoveBookmark = can("DELETE", "/api/manage-jobs/bookmarks/:slug");

  // Quick View Modal
  const [quickViewJob, setQuickViewJob] = useState<
    ViewBookmarkedJobResponseType["data"][number] | null
  >(null);

  // Remove confirmation modal
  const [pendingRemoveJobSlug, setPendingRemoveJobSlug] = useState<
    string | null
  >(null);
  const [isRemoving, setIsRemoving] = useState(false);

  useEffect(() => {
    setJobs(initialJobs);
    setTotalCount(pagination.total);
  }, [initialJobs, pagination.total]);

  useEffect(() => {
    setSearchQuery(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setStatusFilter(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    setSortOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    setPageSize(initialLimit);
  }, [initialLimit]);

  // Đồng bộ trạng thái bookmark đa màn hình (UC-12.03)
  useEffect(() => {
    const handleBookmarkUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        slug: string;
        isBookmarked: boolean;
      }>;
      if (!customEvent.detail) return;
      const { slug, isBookmarked } = customEvent.detail;
      if (!isBookmarked) {
        setJobs((current) => current.filter((j) => j.slug !== slug));
        setTotalCount((current) => Math.max(0, current - 1));
      }
    };

    window.addEventListener("frevia:bookmark-updated", handleBookmarkUpdated);
    return () => {
      window.removeEventListener(
        "frevia:bookmark-updated",
        handleBookmarkUpdated,
      );
    };
  }, []);

  const formatBudget = (job: ViewBookmarkedJobResponseType["data"][number]) => {
    if (job.budgetMin === null || job.budgetMax === null) return t("negotiable");

    const currency = {
      style: "currency" as const,
      currency: "USD",
      maximumFractionDigits: 0,
    };
    return t("budgetRange", {
      min: format.number(job.budgetMin, currency),
      max: format.number(job.budgetMax, currency),
    });
  };

  const formatPostedTime = (value: string | Date) => {
    const hours = Math.max(
      0,
      Math.floor((Date.now() - new Date(value).getTime()) / 3_600_000),
    );
    if (hours < 1) return tCommon("justNow");
    if (hours < 24) return tCommon("hoursAgo", { hours });

    return tCommon("daysAgo", { days: Math.floor(hours / 24) });
  };

  const formatDate = (value: string | Date | null) => {
    if (!value) return "N/A";
    return format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const effectiveBasePath =
    basePath ?? (embedded ? "/freelancer/bookmarks" : "/bookmarks");
  const jobBaseUrl = embedded ? "/freelancer/jobs" : "/job";

  // Cập nhật URL và tải lại dữ liệu khi filter thay đổi
  const navigateWithFilters = (updates: {
    page?: number;
    search?: string;
    status?: string;
    order?: "asc" | "desc";
    limit?: number;
  }) => {
    const targetPage = updates.page ?? 1;
    const targetSearch = updates.search !== undefined ? updates.search : searchQuery;
    const targetStatus = updates.status !== undefined ? updates.status : statusFilter;
    const targetOrder = updates.order !== undefined ? updates.order : sortOrder;
    const targetLimit = updates.limit !== undefined ? updates.limit : pageSize;

    const params = new URLSearchParams();
    if (targetPage > 1) params.set("page", String(targetPage));
    if (targetLimit !== 10) params.set("limit", String(targetLimit));
    if (targetSearch.trim()) params.set("search", targetSearch.trim());
    if (targetStatus && targetStatus !== "all") params.set("status", targetStatus);
    if (targetOrder !== "desc") params.set("order", targetOrder);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `${effectiveBasePath}?${qs}` : effectiveBasePath);
    });
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateWithFilters({ page: 1, search: searchQuery });
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    navigateWithFilters({ page: 1, search: "" });
  };

  const handleStatusFilterChange = (status: string) => {
    setStatusFilter(status);
    navigateWithFilters({ page: 1, status });
  };

  const handleSortOrderToggle = () => {
    const nextOrder = sortOrder === "desc" ? "asc" : "desc";
    setSortOrder(nextOrder);
    navigateWithFilters({ page: 1, order: nextOrder });
  };

  const handlePageSizeChange = (limit: number) => {
    setPageSize(limit);
    navigateWithFilters({ page: 1, limit });
  };

  const handleResetAllFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setSortOrder("desc");
    setPageSize(10);
    navigateWithFilters({
      page: 1,
      search: "",
      status: "all",
      order: "desc",
      limit: 10,
    });
  };

  const removeBookmark = async (slug: string) => {
    if (!canRemoveBookmark) {
      toastError({ message: tBookmark("noPermission") });
      return;
    }
    setIsRemoving(true);
    try {
      await jobApiRequest.removeBookmark(slug);
      // Optimistic update
      setJobs((current) => current.filter((j) => j.slug !== slug));
      setTotalCount((current) => Math.max(0, current - 1));
      if (quickViewJob?.slug === slug) {
        setQuickViewJob(null);
      }
      toastSuccess({ message: t("removed") });
      setPendingRemoveJobSlug(null);
      // Phát sự kiện đồng bộ
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("frevia:bookmark-updated", {
            detail: { slug, isBookmarked: false },
          }),
        );
      }
      router.refresh();
    } catch (error) {
      toastError({ message: getBookmarkErrorMessage(error, tBookmark, true) });
    } finally {
      setIsRemoving(false);
    }
  };

  const isFiltered = Boolean(searchQuery.trim() || statusFilter !== "all");

  if (!canViewBookmarks) {
    return (
      <div
        className={`frevia-landing flex flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)] ${
          embedded ? "min-h-0 flex-1" : "min-h-dvh"
        }`}
      >
        {!embedded && <Header role="FREELANCER" variant="landing" />}
        <main className="flex-1 font-sans">
          <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-10">
            <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] p-12 text-center text-[var(--lp-fg-muted)]">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)]">
                <Bookmark className="size-6" />
              </div>
              <h2 className="text-lg font-medium text-[var(--lp-fg)]">
                {tBookmark("viewListAccessDenied")}
              </h2>
            </div>
          </div>
        </main>
        {!embedded && <Footer variant="landing" />}
      </div>
    );
  }

  return (
    <div
      className={`frevia-landing flex flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)] ${
        embedded ? "min-h-0 flex-1" : "min-h-dvh"
      }`}
    >
      {!embedded && <Header role="FREELANCER" variant="landing" />}

      <main className="flex-1 font-sans">
        {/* Page Header */}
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
              } flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}
            >
              <div>
                <h1 className="display-head text-2xl sm:text-3xl">
                  {t("title")}
                </h1>
                <p className="mt-1.5 text-xs font-normal text-[var(--lp-fg-muted)] sm:text-sm">
                  {t("subtitle")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
                  {t("count", { count: totalCount })}
                </span>
              </div>
            </div>

            {/* Filter and Search Bar (UC-12.01) */}
            <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Keyword Search */}
              <form
                onSubmit={handleSearchSubmit}
                className="relative max-w-md flex-1"
              >
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className="h-10 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] pr-10 pl-10 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] transition-colors focus:border-[var(--lp-accent)] focus:outline-none sm:text-sm"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
              </form>

              {/* Status and Sort Controls */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Status Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1 border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-1">
                  {STATUS_FILTERS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleStatusFilterChange(item.value)}
                      className={`cursor-pointer rounded-none px-3 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                        statusFilter === item.value
                          ? "bg-[var(--lp-inv-bg)] font-semibold text-[var(--lp-inv-fg)]"
                          : "text-[var(--lp-fg-muted)] hover:bg-[var(--lp-bg)] hover:text-[var(--lp-fg)]"
                      }`}
                    >
                      {item.key === "all"
                        ? t("allStatuses")
                        : (JOB_STATUS_KEYS as readonly string[]).includes(
                            item.key,
                          )
                          ? tStatus(item.key)
                          : item.key}
                    </button>
                  ))}
                </div>

                {/* Sort Toggle */}
                <button
                  type="button"
                  onClick={handleSortOrderToggle}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-3.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                  title={sortOrder === "desc" ? t("sortNewest") : t("sortOldest")}
                >
                  <ArrowUpDown className="size-3.5 text-[var(--lp-fg-muted)]" />
                  <span>
                    {sortOrder === "desc" ? t("sortNewest") : t("sortOldest")}
                  </span>
                </button>

                {/* Per Page (Limit) Selector */}
                <div className="hidden items-center gap-1 pl-1 font-mono text-[11px] text-[var(--lp-fg-muted)] sm:flex">
                  <span className="uppercase">{t("perPage")}:</span>
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handlePageSizeChange(size)}
                      className={`h-8 min-w-8 cursor-pointer rounded-none border px-2 font-mono text-xs tabular-nums transition-colors ${
                        pageSize === size
                          ? "border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] font-semibold text-[var(--lp-inv-fg)]"
                          : "border-transparent text-[var(--lp-fg-muted)] hover:border-[var(--lp-ring)] hover:text-[var(--lp-fg)]"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Content Area */}
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
          {/* Loading Transition Indicator */}
          {isPending ? (
            <div className="mb-4 flex animate-pulse items-center justify-center gap-2 py-4 font-mono text-xs uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              <Loader2 className="size-4 animate-spin text-[var(--lp-accent)]" />
              <span>{tCommon("loading")}</span>
            </div>
          ) : null}

          {jobs.length ? (
            <div className={`space-y-4 ${isPending ? "opacity-60 transition-opacity" : ""}`}>
              {jobs.map((job, index) => {
                const availability = getAvailability(job);
                const isAvailableToApply =
                  job.status === "OPEN" && !availability.isClosed;

                return (
                  <motion.div
                    key={job.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: index * 0.03,
                    }}
                    className="group relative flex flex-col justify-between rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 font-sans transition-colors hover:border-[var(--lp-accent)] hover:bg-[var(--lp-bg)]"
                  >
                    <div>
                      {/* Top Badges & Actions */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`v-chip ${
                              availability.key === "closed"
                                ? ""
                                : availability.key === "expired"
                                  ? ""
                                  : availability.isExpiring
                                    ? ""
                                    : "v-chip--active"
                            }`}
                          >
                            <span
                              className={`v-chip__dot ${
                                availability.isExpiring
                                  ? "bg-[var(--lp-error)]!"
                                  : availability.key === "expired"
                                    ? "bg-amber-500!"
                                    : ""
                              }`}
                            />
                            {t(availability.key)}
                          </span>
                          <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-sub)]">
                            {(JOB_STATUS_KEYS as readonly string[]).includes(
                              job.status,
                            )
                              ? tStatus(job.status)
                              : job.status}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-normal text-[var(--lp-fg-muted)]">
                            <Clock className="size-3.5" />
                            {formatPostedTime(job.createdAt)}
                          </span>
                        </div>

                        {/* Top Action Buttons (Quick View & Remove) */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQuickViewJob(job)}
                            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg-muted)] transition-colors outline-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                            title={t("quickView")}
                          >
                            <Eye className="size-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingRemoveJobSlug(job.slug)}
                            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg-muted)] transition-colors outline-none hover:border-[var(--lp-error)]/40 hover:bg-[var(--lp-error)]/8 hover:text-[var(--lp-error)]"
                            title={t("removeAria")}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>

                      {/* Job Title & Budget */}
                      <div className="mt-3.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                        <Link
                          href={`${jobBaseUrl}/${job.slug}`}
                          className="line-clamp-1 text-lg font-medium tracking-[-0.02em] text-[var(--lp-fg)] transition-colors hover:text-[var(--lp-accent)]"
                        >
                          {job.title}
                        </Link>
                        <div className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--lp-fg)] sm:text-sm">
                          {formatBudget(job)}{" "}
                          <span className="font-normal text-[var(--lp-fg-muted)]">
                            (
                            {(JOB_BUDGET_TYPE_KEYS as readonly string[]).includes(
                              job.budgetType,
                            )
                              ? tBudgetType(job.budgetType)
                              : job.budgetType}
                            )
                          </span>
                        </div>
                      </div>

                      {/* Location / Meta */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-normal text-[var(--lp-fg-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" />
                          {t("remoteWorldwide")}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Row: Skills & View Action */}
                    <div className="mt-4 flex flex-col gap-3 border-t border-[var(--lp-ring)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {job.skills?.length > 0 ? (
                          job.skills.map((skill) => (
                            <span
                              key={skill.skillId}
                              className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--lp-fg-sub)]"
                            >
                              {skill.skill.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[var(--lp-fg-muted)]">
                            {t("generalProject")}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setQuickViewJob(job)}
                          className="h-9 cursor-pointer gap-1.5 rounded-none border border-[var(--lp-ring)] px-3 text-xs text-[var(--lp-fg-sub)] hover:border-[var(--lp-accent)] hover:bg-transparent hover:text-[var(--lp-accent)]"
                        >
                          <Eye className="size-3.5" />
                          <span>{t("quickView")}</span>
                        </Button>

                        {isAvailableToApply ? (
                          <Link
                            href={`${jobBaseUrl}/${job.slug}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent)] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-white transition-colors hover:bg-[var(--lp-hero-cta-hover)]"
                          >
                            <BriefcaseBusiness className="size-3.5" />
                            <span>{t("viewJob")}</span>
                            <ArrowRight className="size-3.5" />
                          </Link>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs italic text-[var(--lp-fg-muted)]">
                              {t("applicationsClosed")}
                            </span>
                            <Link
                              href={`${jobBaseUrl}/${job.slug}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                            >
                              <span>{t("viewJob")}</span>
                              <ArrowRight className="size-3" />
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : isFiltered ? (
            /* Empty State for Filters */
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center font-sans"
            >
              <div className="mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                <Search className="size-5" />
              </div>
              <p className="text-base font-medium text-[var(--lp-fg)]">
                {t("noFilterResultsTitle")}
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                {t("noFilterResultsDesc")}
              </p>
              <Button
                onClick={handleResetAllFilters}
                variant="outline"
                className="mt-6 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
              >
                {t("clearFilters")}
              </Button>
            </motion.div>
          ) : (
            /* Empty State when no bookmarks */
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-20 text-center font-sans"
            >
              <div className="mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                <Bookmark className="size-5" />
              </div>
              <p className="text-base font-medium text-[var(--lp-fg)]">
                {t("emptyTitle")}
              </p>
              <p className="mx-auto mt-1.5 max-w-xs text-xs text-[var(--lp-fg-muted)]">
                {t("emptyHint")}
              </p>
              <Button
                asChild
                className="mt-6 h-10 gap-2 rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-5 text-xs font-medium text-[var(--lp-inv-fg)] shadow-none hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
              >
                <Link href={embedded ? "/freelancer/find-work" : "/find-work"}>
                  {t("browseJobs")}
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </motion.div>
          )}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 ? (
            <div className="mt-8 flex flex-col justify-between gap-4 border-t border-[var(--lp-ring)] pt-5 font-sans sm:flex-row sm:items-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
                {t("showingCount", {
                  count: jobs.length,
                  total: pagination.total,
                })}
              </p>

              <div className="flex items-center gap-1.5 self-center sm:self-auto">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                  disabled={pagination.page <= 1 || isPending}
                  onClick={() => navigateWithFilters({ page: pagination.page - 1 })}
                >
                  <ChevronLeft className="size-4" />
                </Button>

                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                  .filter((p) => {
                    return (
                      p === 1 ||
                      p === pagination.totalPages ||
                      Math.abs(p - pagination.page) <= 1
                    );
                  })
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const hasGap = prev && p - prev > 1;

                    return (
                      <span key={p} className="flex items-center">
                        {hasGap ? (
                          <span className="px-1 font-mono text-xs text-[var(--lp-fg-muted)]">
                            ...
                          </span>
                        ) : null}
                        <Button
                          variant={p === pagination.page ? "default" : "outline"}
                          size="sm"
                          className={`size-8 cursor-pointer rounded-none p-0 font-mono text-xs tabular-nums shadow-none ${
                            p === pagination.page
                              ? "border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] font-semibold text-[var(--lp-inv-fg)]"
                              : "border-[var(--lp-ring)] bg-transparent hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                          }`}
                          disabled={isPending}
                          onClick={() => navigateWithFilters({ page: p })}
                        >
                          {p}
                        </Button>
                      </span>
                    );
                  })}

                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                  disabled={
                    pagination.page >= pagination.totalPages || isPending
                  }
                  onClick={() => navigateWithFilters({ page: pagination.page + 1 })}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {/* Job Quick View Modal Dialog (UC-12.01.09) */}
      <Dialog
        open={Boolean(quickViewJob)}
        onOpenChange={(open) => !open && setQuickViewJob(null)}
      >
        <DialogContent className="max-h-[min(46rem,calc(100dvh-2rem))] overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-2xl dark:border-white/12 dark:bg-[#121416]">
          {quickViewJob ? (
            <>
              <DialogHeader>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`rounded-none px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em] ${
                      quickViewJob.status === "OPEN"
                        ? "border-[#0069d3]/40 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/40 dark:bg-[#388efa]/15 dark:text-[#388efa]"
                        : "border-[#090a0c]/15 bg-[#f4f5f7] text-[#686c72] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
                    }`}
                  >
                    {tStatus(quickViewJob.status)}
                  </Badge>
                  <span className="flex items-center gap-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    <Clock className="size-3.5" />
                    {formatPostedTime(quickViewJob.createdAt)}
                  </span>
                </div>
                <DialogTitle className="text-xl font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {quickViewJob.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {t("quickViewDescription")}
                </DialogDescription>
              </DialogHeader>

              {/* Quick View Content Details */}
              <div className="my-4 space-y-4 text-xs text-[#090a0c] sm:text-sm dark:text-[#f0f2f5]">
                {/* Highlights grid */}
                <div className="grid grid-cols-2 gap-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                      {tCommon("budget", { defaultValue: "Budget" })}
                    </span>
                    <p className="mt-0.5 font-mono font-semibold tabular-nums">
                      {formatBudget(quickViewJob)}
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                      {tCommon("deadline", { defaultValue: "Deadline" })}
                    </span>
                    <p className="mt-0.5 font-semibold">
                      {formatDate(quickViewJob.deadline)}
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                      {tCommon("expires", { defaultValue: "Expires" })}
                    </span>
                    <p className="mt-0.5 font-semibold">
                      {formatDate(quickViewJob.expiryDate)}
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                      {t("client")}
                    </span>
                    <p className="mt-0.5 font-mono font-semibold">
                      Client #{quickViewJob.clientId}
                    </p>
                  </div>
                </div>

                {/* Description snippet */}
                <div>
                  <h4 className="mb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("description")}
                  </h4>
                  <div className="max-h-56 overflow-y-auto rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-[#4b5563] dark:border-white/10 dark:bg-[#090a0c] dark:text-[#e4e4e7]">
                    {quickViewJob.description}
                  </div>
                </div>

                {/* Skills */}
                <div>
                  <h4 className="mb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("skillsRequired")}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {quickViewJob.skills?.length ? (
                      quickViewJob.skills.map((skill) => (
                        <span
                          key={skill.skillId}
                          className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.04em] text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                        >
                          {skill.skill.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                        {t("generalProject")}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick View Footer Actions */}
              <div className="mt-4 flex flex-col-reverse gap-2 border-t border-[#090a0c]/10 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
                <Button
                  variant="outline"
                  onClick={() => setQuickViewJob(null)}
                  className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 text-xs shadow-none dark:border-white/15"
                >
                  {tCommon("close", { defaultValue: "Close" })}
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    asChild
                    className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 text-xs shadow-none dark:border-white/15"
                  >
                    <Link href={`${jobBaseUrl}/${quickViewJob.slug}`}>
                      {t("viewFullJob")}
                    </Link>
                  </Button>

                  {quickViewJob.status === "OPEN" ? (
                    <Button
                      asChild
                      className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 text-xs font-medium text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                    >
                      <Link href={`${jobBaseUrl}/${quickViewJob.slug}`}>
                        {t("applyJob")}
                        <ArrowRight className="ml-1 size-3.5" />
                      </Link>
                    </Button>
                  ) : (
                    <span className="text-xs italic text-[#686c72] dark:text-[#9a9fa5]">
                      {t("applicationsClosed")}
                    </span>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Remove Bookmark Alert Dialog */}
      <AlertDialog
        open={pendingRemoveJobSlug !== null}
        onOpenChange={(open) => !open && setPendingRemoveJobSlug(null)}
      >
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <div>
              <AlertDialogTitle className="font-sans text-base font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("removeTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 font-sans text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {t("removeHint")}
              </AlertDialogDescription>
            </div>

            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                disabled={isRemoving}
                onClick={() =>
                  pendingRemoveJobSlug && void removeBookmark(pendingRemoveJobSlug)
                }
                className="group flex w-full cursor-pointer items-center justify-between rounded-none border border-[#e7000b]/30 bg-[#e7000b]/8 px-3.5 py-2.5 text-[#e7000b] transition-colors outline-none hover:bg-[#e7000b] hover:text-white disabled:opacity-50 dark:border-[#ff6467]/30 dark:bg-[#ff6467]/10 dark:text-[#ff6467] dark:hover:bg-[#ff6467] dark:hover:text-[#090a0c]"
              >
                <div className="flex items-center gap-2.5">
                  {isRemoving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5" />
                  )}
                  <span className="text-xs font-medium">
                    {t("removeBookmark")}
                  </span>
                </div>
                <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>

              <AlertDialogCancel
                disabled={isRemoving}
                className="m-0 flex h-auto w-full cursor-pointer items-center justify-between rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3.5 py-2.5 text-[#090a0c] transition-colors outline-none hover:bg-[#ffffff] disabled:opacity-50 dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#121416]"
              >
                <div className="flex items-center gap-2.5">
                  <X className="size-3.5" />
                  <span className="text-xs font-medium">
                    {tCommon("cancel")}
                  </span>
                </div>
                <ChevronRight className="size-3.5 opacity-60" />
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {!embedded && <Footer variant="landing" />}
    </div>
  );
}
