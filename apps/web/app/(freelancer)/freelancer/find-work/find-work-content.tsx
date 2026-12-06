"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type FormEvent,
  type MouseEvent,
} from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Bookmark,
  Loader2,
  RefreshCw,
  Search,
  SearchX,
  Trash2,
} from "@/components/icons";

import jobApiRequest from "@/apiRequests/job";
import recommendationApiRequest from "@/apiRequests/recommendation";
import savedSearchApiRequest from "@/apiRequests/saved-search";
import { Footer } from "@/components/footer";
import { Header, type UserRole } from "@/components/header";
import { MatchingProgressBar } from "@/components/matching-progress-bar";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import type {
  GetMeResType,
  JobAlertType,
  JobCategoryBrowseItemType,
  RecommendationComponentsType,
  RecommendedJobType,
  SavedSearchType,
  ViewJobDetailResType,
  ViewListJobResponseType,
} from "@shared/types";
import { getBookmarkErrorMessage } from "@/lib/utils";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  JobCardListSkeleton,
  SavedSearchesListSkeleton,
} from "../../_components/freelancer-browse-skeletons";
import { JobCard } from "../../_components/job-card";
import { RecommendationExplanationDialog } from "../../_components/recommendation-explanation-dialog";
import { HomeProfileSidebar } from "../../_components/home-profile-sidebar";
import { ProjectHeroBanner } from "../../_components/project-hero-banner";
import { JobPagination } from "../../_components/job-pagination";
import { SavedSearchDetailDialog } from "../saved-searches/saved-search-detail-dialog";
import { ClientDirectory } from "./client-directory";
import "@/app/components/home-landing.css";

export type HomeTab =
  | "best-matches"
  | "most-recent"
  | "saved-searches"
  | "saved-jobs"
  | "find-clients";

type FindWorkContentProps = {
  role: UserRole;
  user?: GetMeResType | null;
  initialJobs: ViewListJobResponseType["data"];
  initialPagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  initialKeyword?: string;
  initialCategory?: string;
  initialBudget?: string;
  initialTime?: string;
  initialSort?: string;
  initialBookmarkedSlugs?: string[];
  initialBookmarkedJobs?: ViewJobDetailResType[];
  initialSavedSearches?: SavedSearchType[];
  initialJobAlerts?: JobAlertType[];
  initialCategories?: JobCategoryBrowseItemType[];
  initialRecommendedJobs?: RecommendedJobType[];
  initialRecommendedJobsUpdatedAt?: string | null;
  embedded?: boolean;
  basePath?: string;
  initialTab?: HomeTab;
};

// Stable fallbacks: synchronization effects must not receive a fresh array
// on every render when a tab does not load job-related data.
const EMPTY_SLUGS: string[] = [];
const EMPTY_JOBS: ViewJobDetailResType[] = [];
const EMPTY_SEARCHES: SavedSearchType[] = [];
const EMPTY_CATEGORIES: JobCategoryBrowseItemType[] = [];
const EMPTY_RECOMMENDATIONS: RecommendedJobType[] = [];

function JobListSkeleton() {
  return <JobCardListSkeleton />;
}

interface RecommendedJobFilterableExtra {
  category?: { slug?: string };
  hiringType?: string;
  proposalsCount?: number;
}

function formatRelativeUpdatedAt(
  iso: string | null | undefined,
  tRec: ReturnType<typeof useTranslations<"recommendation">>,
): string {
  if (!iso) return "";
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return tRec("updatedJustNow");
  if (mins < 60) return tRec("updatedMinutesAgo", { count: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return tRec("updatedHoursAgo", { count: hours });
  return tRec("updatedDaysAgo", { count: Math.floor(hours / 24) });
}

export function FindWorkContent({
  role,
  user = null,
  initialJobs,
  initialPagination,
  initialKeyword = "",
  initialBookmarkedSlugs = EMPTY_SLUGS,
  initialBookmarkedJobs = EMPTY_JOBS,
  initialSavedSearches = EMPTY_SEARCHES,
  initialCategories = EMPTY_CATEGORIES,
  initialRecommendedJobs = EMPTY_RECOMMENDATIONS,
  initialRecommendedJobsUpdatedAt = null,
  embedded = false,
  basePath,
  initialTab,
}: FindWorkContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("findWork");
  const tRec = useTranslations("recommendation");
  const tBookmark = useTranslations("bookmark");
  const tSaved = useTranslations("savedSearches");
  const tSidebar = useTranslations("homeProfileSidebar");
  const [isPending, startTransition] = useTransition();

  const [searchInput, setSearchInput] = useState(initialKeyword);
  const [viewingSavedSearch, setViewingSavedSearch] =
    useState<SavedSearchType | null>(null);
  const [deletingSavedSearch, setDeletingSavedSearch] =
    useState<SavedSearchType | null>(null);
  const [isDeletingSavedSearch, setIsDeletingSavedSearch] = useState(false);

  const [bookmarkedSlugs, setBookmarkedSlugs] = useState(
    () => new Set(initialBookmarkedSlugs),
  );
  const [bookmarkedJobs, setBookmarkedJobs] = useState<ViewJobDetailResType[]>(
    () => initialBookmarkedJobs ?? [],
  );
  const [pendingBookmarkSlug, setPendingBookmarkSlug] = useState<string | null>(
    null,
  );
  const [savedSearches, setSavedSearches] = useState<SavedSearchType[]>(
    () => initialSavedSearches ?? [],
  );
  const [isLoadingSavedSearches, setIsLoadingSavedSearches] = useState(false);

  const { can } = useActionPermission();
  const canViewBookmarks = can("GET", "/api/manage-jobs/bookmarks");
  const canAddBookmark = can("POST", "/api/manage-jobs/jobs/:slug/bookmark");
  const canRemoveBookmark = can("DELETE", "/api/manage-jobs/bookmarks/:slug");
  const canViewSavedSearches = can("GET", "/api/saved-searches");
  const canViewSavedSearchDetail = can("GET", "/api/saved-searches/:id");
  const canDeleteSavedSearch = can("DELETE", "/api/saved-searches/:id");
  const canViewRecommendedJobs = can("GET", "/api/recommendations/jobs");
  const canViewRecommendationExplanation = can(
    "GET",
    "/api/recommendations/:id/explanation",
  );

  const canBookmark =
    role === "FREELANCER" && (canAddBookmark || canRemoveBookmark);

  // Tab State for Home View - Ưu tiên route path (e.g. /find-work/most-recent)
  const getTabFromContext = useCallback((): HomeTab => {
    const currentPath =
      pathname ||
      (typeof window !== "undefined" ? window.location.pathname : "");
    if (currentPath.includes("/most-recent")) return "most-recent";
    if (currentPath.includes("/saved-jobs")) return "saved-jobs";
    if (currentPath.includes("/saved-searches")) return "saved-searches";
    if (currentPath.includes("/find-clients")) return "find-clients";
    if (currentPath.includes("/best-matches")) return "best-matches";
    if (initialTab) return initialTab;
    const requestedTab = searchParams.get("tab") as HomeTab | null;
    if (
      requestedTab &&
      [
        "best-matches",
        "most-recent",
        "saved-searches",
        "saved-jobs",
        "find-clients",
      ].includes(requestedTab)
    ) {
      if (requestedTab === "best-matches" && !canViewRecommendedJobs) {
        return "most-recent";
      }
      return requestedTab;
    }
    return canViewRecommendedJobs ? "best-matches" : "most-recent";
  }, [pathname, searchParams, initialTab, canViewRecommendedJobs]);

  const [activeTab, setActiveTab] = useState<HomeTab>(getTabFromContext);

  useEffect(() => {
    if (activeTab === "best-matches" && !canViewRecommendedJobs) {
      setActiveTab("most-recent");
    }
  }, [activeTab, canViewRecommendedJobs]);

  useEffect(() => {
    setActiveTab(getTabFromContext());
  }, [getTabFromContext]);

  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromContext());
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [getTabFromContext]);

  useEffect(() => {
    setSavedSearches(initialSavedSearches ?? []);
  }, [initialSavedSearches]);

  useEffect(() => {
    if (activeTab !== "saved-searches" || !canViewSavedSearches) return;

    let isCancelled = false;
    setIsLoadingSavedSearches(true);

    void savedSearchApiRequest
      .getSavedSearches()
      .then((res) => {
        if (!isCancelled && res.data) {
          setSavedSearches(res.data);
        }
      })
      .catch(() => {
        // Giữ dữ liệu hiện có nếu fetch lại thất bại
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingSavedSearches(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [activeTab, canViewSavedSearches]);

  // State management for AI recommendations
  const [recommendedJobs, setRecommendedJobs] = useState<RecommendedJobType[]>(
    () => initialRecommendedJobs ?? [],
  );
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [hasFetchedRecs, setHasFetchedRecs] = useState(
    () => (initialRecommendedJobs?.length ?? 0) > 0,
  );

  // Explanation Dialog State
  const [explanationModal, setExplanationModal] = useState<{
    open: boolean;
    recommendationId: number | null;
    jobTitle: string;
    components?: RecommendationComponentsType;
    matchScore?: number;
  }>({
    open: false,
    recommendationId: null,
    jobTitle: "",
  });

  const effectiveBasePath = basePath ?? "/freelancer/find-work/best-matches";
  const jobBaseUrl = "/freelancer/jobs";

  const categoryFilter = searchParams.get("category");
  const budgetFilter = searchParams.get("budget");
  const hiringTypeFilter = searchParams.get("hiringType");
  const timeFilter = searchParams.get("time");
  const proposalsFilter = searchParams.get("proposals");

  const activeFiltersCount = [
    Boolean(categoryFilter),
    Boolean(budgetFilter),
    Boolean(proposalsFilter),
    Boolean(hiringTypeFilter),
    Boolean(timeFilter),
  ].filter(Boolean).length;

  const filteredRecommendedJobs = useMemo(() => {
    return recommendedJobs.filter((rec) => {
      const job = rec.job;
      if (!job) return false;
      const jobExtra = job as unknown as RecommendedJobFilterableExtra;

      // Category filter
      if (categoryFilter && categoryFilter !== "all") {
        const catSlugs = categoryFilter
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const jobCatSlug = jobExtra.category?.slug?.toLowerCase();
        if (!jobCatSlug || !catSlugs.includes(jobCatSlug)) {
          return false;
        }
      }

      // Budget filter
      if (budgetFilter && budgetFilter !== "all") {
        const min = job.budgetMin ?? 0;
        const max = job.budgetMax ?? job.budgetMin ?? 0;
        if (budgetFilter === "under-500" && max > 500) return false;
        if (budgetFilter === "500-1000" && (min > 1000 || max < 500)) return false;
        if (budgetFilter === "1000-5000" && (min > 5000 || max < 1000)) return false;
        if (budgetFilter === "5000-plus" && max < 5000) return false;
      }

      // Hiring type filter
      if (
        hiringTypeFilter &&
        (hiringTypeFilter === "SINGLE" || hiringTypeFilter === "MULTIPLE")
      ) {
        if (jobExtra.hiringType && jobExtra.hiringType !== hiringTypeFilter) {
          return false;
        }
      }

      // Time filter
      if (timeFilter && timeFilter !== "all") {
        const timeRanges: Record<string, number> = {
          today: 1,
          "last-3-days": 3,
          "last-7-days": 7,
          "last-30-days": 30,
        };
        const days = timeRanges[timeFilter];
        if (days && job.createdAt) {
          const jobDate = new Date(job.createdAt).getTime();
          const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
          if (jobDate < cutoff) return false;
        }
      }

      // Proposals filter
      if (proposalsFilter) {
        const pFilters = proposalsFilter.split(",");
        const count = jobExtra.proposalsCount ?? 0;
        const matchProp = pFilters.some((f) => {
          if (f === "fewer-than-5") return count < 5;
          if (f === "5-to-10") return count >= 5 && count <= 10;
          if (f === "10-to-15") return count >= 10 && count <= 15;
          if (f === "15-to-20") return count >= 15 && count <= 20;
          if (f === "20-to-50") return count >= 20 && count <= 50;
          return false;
        });
        if (!matchProp) return false;
      }

      return true;
    });
  }, [
    recommendedJobs,
    categoryFilter,
    budgetFilter,
    hiringTypeFilter,
    timeFilter,
    proposalsFilter,
  ]);

  useEffect(() => {
    setBookmarkedSlugs(new Set(initialBookmarkedSlugs));
  }, [initialBookmarkedSlugs]);

  useEffect(() => {
    setBookmarkedJobs(initialBookmarkedJobs ?? []);
  }, [initialBookmarkedJobs]);

  useEffect(() => {
    setSavedSearches(initialSavedSearches ?? []);
  }, [initialSavedSearches]);

  useEffect(() => {
    setSearchInput(initialKeyword);
  }, [initialKeyword]);

  // Synchronize bookmarks across tabs
  useEffect(() => {
    const handleBookmarkUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        slug: string;
        isBookmarked: boolean;
      }>;
      if (!customEvent.detail) return;
      const { slug, isBookmarked } = customEvent.detail;
      setBookmarkedSlugs((current) => {
        const next = new Set(current);
        if (isBookmarked) {
          next.add(slug);
        } else {
          next.delete(slug);
        }
        return next;
      });
    };

    window.addEventListener("frevia:bookmark-updated", handleBookmarkUpdated);
    return () => {
      window.removeEventListener(
        "frevia:bookmark-updated",
        handleBookmarkUpdated,
      );
    };
  }, []);

  // Fetch recommendations when freelancer selects "best-matches" tab
  useEffect(() => {
    if (
      activeTab === "best-matches" &&
      canViewRecommendedJobs &&
      !hasFetchedRecs &&
      role === "FREELANCER"
    ) {
      setIsLoadingRecs(true);
      recommendationApiRequest
        .getRecommendedJobs(5, false)
        .then((res) => {
          setRecommendedJobs(res.data.data ?? []);
          setRecsUpdatedAt(res.data.updatedAt ?? null);
          setHasFetchedRecs(true);
        })
        .catch(() => {
          setRecommendedJobs([]);
          setHasFetchedRecs(true);
        })
        .finally(() => {
          setIsLoadingRecs(false);
        });
    }
  }, [activeTab, canViewRecommendedJobs, hasFetchedRecs, role]);

  const [refreshJobId, setRefreshJobId] = useState<string | null>(null);
  const [isRefreshingRecs, setIsRefreshingRecs] = useState(false);
  const [refreshPercent, setRefreshPercent] = useState<number | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshCompletedToken, setRefreshCompletedToken] = useState(0);
  const [recsUpdatedAt, setRecsUpdatedAt] = useState<string | null>(
    () => initialRecommendedJobsUpdatedAt ?? null,
  );
  const [dismissingJobId, setDismissingJobId] = useState<number | null>(null);

  const reloadRecommendedJobs = useCallback(async (fresh = true) => {
    setIsRefreshingRecs(true);
    try {
      const res = await recommendationApiRequest.getRecommendedJobs(5, fresh);
      const isFallback = Boolean(res.data.notice || (fresh && res.data.fromCache));
      const nextItems = res.data.data ?? [];
      if (!isFallback || nextItems.length > 0) {
        setRecommendedJobs(nextItems);
      }
      if (res.data.updatedAt !== undefined) {
        setRecsUpdatedAt(res.data.updatedAt ?? null);
      }
      setHasFetchedRecs(true);
      if (isFallback) {
        const msg =
          res.data.notice === "AI_FEATURE_DISABLED"
            ? tRec("refreshMaintenance")
            : tRec("refreshUnavailable");
        setRefreshError(msg);
        toastError({ message: msg });
      } else {
        setRefreshError(null);
        setRefreshCompletedToken((n) => n + 1);
        toastSuccess({ message: tRec("refreshJobsSuccess") });
      }
    } catch {
      const msg = tRec("refreshJobsFailed");
      setRefreshError(msg);
      toastError({ message: msg });
    } finally {
      setIsRefreshingRecs(false);
    }
  }, [tRec]);

  const refreshRecommendations = async () => {
    if (isRefreshingRecs || refreshJobId) return;
    setRefreshError(null);
    setIsRefreshingRecs(true);
    try {
      const res = await recommendationApiRequest.refreshJobs();
      setRefreshJobId(res.data.jobId);
      setIsRefreshingRecs(false);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 429) {
        setIsRefreshingRecs(false);
        toastError({ message: tRec("refreshCooldown") });
        return;
      }
      if (status !== 403 && status !== 404) {
        const code = (err as { code?: string; response?: { code?: string } })?.code ??
          (err as { response?: { code?: string } })?.response?.code;
        const msg =
          code === "AI_FEATURE_DISABLED"
            ? tRec("refreshMaintenance")
            : tRec("refreshUnavailable");
        setRefreshError(msg);
        setIsRefreshingRecs(false);
        toastError({ message: msg });
        return;
      }
      await reloadRecommendedJobs(true);
    }
  };

  const handleDismissJob = async (jobId: number) => {
    setDismissingJobId(jobId);
    try {
      await recommendationApiRequest.dismiss("jd", jobId, "not_relevant");
      setRecommendedJobs((prev) => prev.filter((item) => item.job.id !== jobId));
      toastSuccess({ message: tRec("dismissJobSuccess") });
    } catch {
      toastError({ message: tRec("dismissJobFailed") });
    } finally {
      setDismissingJobId(null);
    }
  };

  const handleViewExplanation = (
    recommendationId: number,
    jobTitle: string,
    components?: RecommendationComponentsType,
    matchScore?: number,
  ) => {
    setExplanationModal({
      open: true,
      recommendationId,
      jobTitle,
      components,
      matchScore,
    });
  };

  const jobs = initialJobs ?? [];
  const pagination = initialPagination ?? {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  };

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());

    for (const [name, value] of Object.entries(updates)) {
      if (value === null || value === "" || value === "all") {
        params.delete(name);
      } else {
        params.set(name, value);
      }
    }

    if (!("page" in updates)) {
      params.set("page", "1");
    }

    const query = params.toString();
    const targetBase = `/freelancer/find-work/${activeTab}`;
    startTransition(() => {
      router.push(query ? `${targetBase}?${query}` : targetBase, {
        scroll: false,
      });
    });
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const query = searchInput.trim();
    if (query) {
      router.push(`/freelancer/search/jobs?q=${encodeURIComponent(query)}`);
    } else {
      router.push("/freelancer/search/jobs");
    }
  };

  const handleTabSelect = (tab: HomeTab) => {
    setActiveTab(tab);
    const isFilterTab = tab === "best-matches" || tab === "most-recent";
    const params = new URLSearchParams(searchParams.toString());
    params.delete("tab");
    params.delete("keyword");
    params.delete("page");
    if (!isFilterTab) {
      params.delete("category");
      params.delete("budget");
      params.delete("hiringType");
      params.delete("time");
      params.delete("proposals");
    }
    const query = params.toString();
    const targetUrl = `/freelancer/find-work/${tab}${query ? `?${query}` : ""}`;
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", targetUrl);
    }
  };

  const applySavedSearch = (savedSearch: SavedSearchType) => {
    const nextParams = new URLSearchParams();
    const sp = (savedSearch.searchParams ?? {}) as Record<string, unknown>;

    for (const [key, value] of Object.entries(sp)) {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        if (key === "keyword") {
          nextParams.set("q", String(value));
        } else {
          nextParams.set(key, String(value));
        }
      }
    }

    const queryText = sp.q || sp.keyword;
    if (queryText && !nextParams.has("q")) {
      nextParams.set("q", String(queryText));
    }

    const query = nextParams.toString();
    router.push(query ? `/freelancer/search/jobs?${query}` : "/freelancer/search/jobs");
  };

  const handleConfirmDeleteSavedSearch = async () => {
    if (
      !deletingSavedSearch ||
      !canDeleteSavedSearch ||
      isDeletingSavedSearch
    ) {
      return;
    }

    const targetId = deletingSavedSearch.id;
    setIsDeletingSavedSearch(true);

    try {
      await savedSearchApiRequest.delete(targetId);
      setSavedSearches((prev) => prev.filter((item) => item.id !== targetId));
      setDeletingSavedSearch(null);
      toastSuccess({ message: t("savedSearchDeleted") });
    } catch {
      toastError({ message: t("savedSearchDeleteFailed") });
    } finally {
      setIsDeletingSavedSearch(false);
    }
  };

  const goToPage = (nextPage: number) => {
    updateParams({ page: String(nextPage) });
  };

  const handlePageSizeChange = (newSize: number) => {
    updateParams({ limit: String(newSize), page: "1" });
  };

  const toggleBookmark = async (slug: string, event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canBookmark || pendingBookmarkSlug) return;

    const isBookmarked = bookmarkedSlugs.has(slug);
    if (isBookmarked && !canRemoveBookmark) {
      toastError({ message: tBookmark("noPermission") });
      return;
    }
    if (!isBookmarked && !canAddBookmark) {
      toastError({ message: tBookmark("noPermission") });
      return;
    }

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
        const addedJob = jobs.find((j) => j.slug === slug);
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

  return (
    <div
      className={`frevia-landing flex flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)] ${
        embedded ? "min-h-0 flex-1" : "min-h-dvh"
      }`}
    >
      {!embedded && <Header role={role} variant="landing" />}

      <main className="flex-1">
        <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-8 lg:px-10">
          <div className="space-y-5">
            {/* 1. Project Hero Banner (from Schema / Project Assets) */}
            <ProjectHeroBanner />

            {/* 3. Search Bar Input */}
            {activeTab !== "find-clients" && (
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col gap-2 border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-2.5 sm:flex-row sm:items-center sm:p-3"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t("searchPlaceholder")}
                    className="h-10 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] pr-4 pl-10 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent)] px-5 font-mono text-xs uppercase tracking-[0.08em] text-white transition-colors hover:bg-[var(--lp-hero-cta-hover)]"
                >
                  <span>{t("searchPage.search")}</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </button>
              </form>
            )}

            {/* 4. Unified Tabs Row */}
            <div className="flex items-center justify-between border-b border-[var(--lp-ring)]">
              <div className="flex flex-wrap items-center gap-1">
                {/* Best matches */}
                {canViewRecommendedJobs && (
                  <button
                    type="button"
                    onClick={() => handleTabSelect("best-matches")}
                    className={`cursor-pointer border-b-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                      activeTab === "best-matches"
                        ? "border-[var(--lp-accent)] font-semibold text-[var(--lp-fg)]"
                        : "border-transparent text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                    }`}
                  >
                    <span>{t("bestMatches")}</span>
                    {filteredRecommendedJobs.length > 0 && (
                      <span className="ml-2 inline-flex items-center border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-1.5 py-0.5 font-mono text-[10px] font-normal tabular-nums text-[var(--lp-fg-muted)]">
                        {filteredRecommendedJobs.length}
                      </span>
                    )}
                  </button>
                )}

                {/* Most recent */}
                <button
                  type="button"
                  onClick={() => handleTabSelect("most-recent")}
                  className={`cursor-pointer border-b-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                    activeTab === "most-recent"
                      ? "border-[var(--lp-accent)] font-semibold text-[var(--lp-fg)]"
                      : "border-transparent text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  }`}
                >
                  <span>{t("mostRecent")}</span>
                  <span className="ml-2 inline-flex items-center border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-1.5 py-0.5 font-mono text-[10px] font-normal tabular-nums text-[var(--lp-fg-muted)]">
                    {pagination.total}
                  </span>
                </button>

                {/* Saved searches */}
                {canViewSavedSearches && (
                  <button
                    type="button"
                    onClick={() => handleTabSelect("saved-searches")}
                    className={`cursor-pointer border-b-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                      activeTab === "saved-searches"
                        ? "border-[var(--lp-accent)] font-semibold text-[var(--lp-fg)]"
                        : "border-transparent text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                    }`}
                  >
                    <span>{t("savedSearches")}</span>
                    {savedSearches.length > 0 && (
                      <span className="ml-2 inline-flex items-center border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-1.5 py-0.5 font-mono text-[10px] font-normal tabular-nums text-[var(--lp-fg-muted)]">
                        {savedSearches.length}
                      </span>
                    )}
                  </button>
                )}

                {/* Saved jobs */}
                <button
                  type="button"
                  onClick={() => handleTabSelect("saved-jobs")}
                  className={`cursor-pointer border-b-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                    activeTab === "saved-jobs"
                      ? "border-[var(--lp-accent)] font-semibold text-[var(--lp-fg)]"
                      : "border-transparent text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  }`}
                >
                  <span>{t("savedJobs")}</span>
                  {bookmarkedSlugs.size > 0 && (
                    <span className="ml-2 inline-flex items-center border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-1.5 py-0.5 font-mono text-[10px] font-normal tabular-nums text-[var(--lp-fg-muted)]">
                      {bookmarkedSlugs.size}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTabSelect("find-clients")}
                  className={`cursor-pointer border-b-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                    activeTab === "find-clients"
                      ? "border-[var(--lp-accent)] font-semibold text-[var(--lp-fg)]"
                      : "border-transparent text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  }`}
                >
                  {t("findClients")}
                </button>
              </div>
            </div>

            {/* Compact Mobile Profile / KYC Strip (so new freelancers see KYC & profile completion without scrolling past jobs) */}
            <div className="flex items-center justify-between gap-3 border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-4 py-3 lg:hidden">
              <Link
                href="/freelancer/profile"
                className="min-w-0 flex-1 text-xs font-medium text-[var(--lp-fg)] hover:text-[var(--lp-accent)]"
              >
                <span className="truncate font-semibold">
                  {user?.profile?.displayName || tSidebar("defaultName")}
                </span>
                <span className="ml-2 font-mono text-[11px] tabular-nums text-[var(--lp-accent)]">
                  · {tSidebar("completeProfile")} 40%
                </span>
              </Link>
              <Link
                href="/freelancer/profile?tab=identity"
                className="inline-flex shrink-0 items-center gap-1 border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--lp-accent)] hover:border-[var(--lp-accent)]"
              >
                {tSidebar("getIdvBadge")}
              </Link>
            </div>

            {/* 5. Two-Column Home Content */}
            <div className="flex flex-col items-start gap-8 pt-1 lg:flex-row">
              {/* Left / Main Column: Tab content */}
              <div className="w-full min-w-0 flex-1 space-y-4">
                {/* TAB: FIND CLIENTS */}
                {activeTab === "find-clients" && <ClientDirectory />}

                {/* TAB 1: BEST MATCHES */}
                {activeTab === "best-matches" && canViewRecommendedJobs && (
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-ring)] pb-3">
                      <span className="text-xs text-[var(--lp-fg-muted)]">
                        {t("recsSubtitle")}
                      </span>
                      <div className="flex items-center gap-3">
                        {recsUpdatedAt && (
                          <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                            {formatRelativeUpdatedAt(recsUpdatedAt, tRec)}
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={
                            isLoadingRecs ||
                            isRefreshingRecs ||
                            Boolean(refreshJobId)
                          }
                          onClick={refreshRecommendations}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-sub)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)] disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`size-3 ${
                              isRefreshingRecs || refreshJobId
                                ? "animate-spin text-[var(--lp-accent)]"
                                : ""
                            }`}
                          />
                          <span>
                            {refreshPercent !== null
                              ? `${t("refresh")} (${refreshPercent}%)`
                              : t("refresh")}
                          </span>
                        </button>
                      </div>
                    </div>

                    <MatchingProgressBar
                      jobId={refreshJobId}
                      isRefreshing={isRefreshingRecs}
                      refreshError={refreshError}
                      completedToken={refreshCompletedToken}
                      onJobReady={() => {
                        void reloadRecommendedJobs(true).finally(() => {
                          setRefreshJobId(null);
                        });
                      }}
                      onProgressChange={setRefreshPercent}
                      onClose={() => {
                        setRefreshJobId(null);
                        setRefreshError(null);
                      }}
                    />

                    {!hasFetchedRecs ||
                    (isLoadingRecs && recommendedJobs.length === 0) ? (
                      <JobListSkeleton />
                    ) : filteredRecommendedJobs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center font-sans">
                        <p className="text-base font-medium tracking-[-0.01em] text-[var(--lp-fg)]">
                          {recommendedJobs.length === 0
                            ? tRec("emptyRecommendationsTitle")
                            : t("emptyTitle")}
                        </p>
                        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--lp-fg-muted)]">
                          {recommendedJobs.length === 0
                            ? tRec("emptyRecommendationsDesc")
                            : t("emptyDescription")}
                        </p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                          {recommendedJobs.length === 0 ? (
                            <>
                              <Link
                                href="/freelancer/profile"
                                className="inline-flex h-9 items-center rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-4 text-xs font-medium text-[var(--lp-inv-fg)] transition-colors hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
                              >
                                {tRec("updateProfile")}
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleTabSelect("most-recent")}
                                className="inline-flex h-9 cursor-pointer items-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 text-xs font-medium text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                              >
                                {tRec("browseRecentJobs")}
                              </button>
                            </>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 cursor-pointer rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                              onClick={() => {
                                updateParams({
                                  category: null,
                                  budget: null,
                                  proposals: null,
                                  hiringType: null,
                                  time: null,
                                  page: "1",
                                });
                              }}
                            >
                              {t("clearFilters")}
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {filteredRecommendedJobs.map((rec, index) => (
                          <div key={`rec-${rec.job.id}`} className="space-y-1.5">
                            <JobCard
                              job={rec.job}
                              index={index}
                              jobBaseUrl={jobBaseUrl}
                              filterBasePath={effectiveBasePath}
                              canBookmark={canBookmark}
                              isBookmarked={bookmarkedSlugs.has(rec.job.slug)}
                              isBookmarkPending={
                                pendingBookmarkSlug === rec.job.slug
                              }
                              onToggleBookmark={toggleBookmark}
                              matchScore={rec.score}
                              components={rec.components}
                              recommendationId={rec.recommendationId}
                              variant="editorial"
                              onViewExplanation={
                                canViewRecommendationExplanation
                                  ? (id, jobTitle) =>
                                      handleViewExplanation(
                                        id,
                                        jobTitle,
                                        rec.components,
                                        rec.score,
                                      )
                                  : undefined
                              }
                            />
                            <div className="flex justify-end pr-1">
                              <button
                                type="button"
                                disabled={dismissingJobId === rec.job.id}
                                onClick={() => void handleDismissJob(rec.job.id)}
                                className="cursor-pointer font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-error)] disabled:opacity-50"
                              >
                                {dismissingJobId === rec.job.id
                                  ? tRec("dismissing")
                                  : tRec("dismissJob")}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: MOST RECENT */}
                {activeTab === "most-recent" && (
                  <div>
                    {isPending ? (
                      <JobListSkeleton />
                    ) : jobs.length === 0 ? (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center font-sans"
                      >
                        <div className="mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                          <SearchX className="size-5" />
                        </div>
                        <p className="text-base font-medium text-[var(--lp-fg)]">
                          {t("emptyTitle")}
                        </p>
                        <p className="mt-1.5 text-xs text-[var(--lp-fg-muted)]">
                          {t("emptyDescription")}
                        </p>
                        {activeFiltersCount > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-5 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                            onClick={() => {
                              updateParams({
                                category: null,
                                budget: null,
                                proposals: null,
                                hiringType: null,
                                time: null,
                                page: "1",
                              });
                            }}
                          >
                            {t("clearFilters")}
                          </Button>
                        )}
                      </motion.div>
                    ) : (
                      <div className="space-y-4">
                        {jobs.map((job, index) => (
                          <JobCard
                            key={job.id}
                            job={job}
                            index={index}
                            jobBaseUrl={jobBaseUrl}
                            filterBasePath={effectiveBasePath}
                            canBookmark={canBookmark}
                            isBookmarked={bookmarkedSlugs.has(job.slug)}
                            isBookmarkPending={pendingBookmarkSlug === job.slug}
                            onToggleBookmark={toggleBookmark}
                            variant="editorial"
                          />
                        ))}
                      </div>
                    )}

                    {/* Pagination */}
                    {pagination.totalPages > 1 && (
                      <JobPagination
                        currentPage={pagination.page}
                        totalPages={pagination.totalPages}
                        totalResults={pagination.total}
                        pageSize={pagination.limit}
                        onPageChange={goToPage}
                        onPageSizeChange={handlePageSizeChange}
                        isLoading={isPending}
                      />
                    )}
                  </div>
                )}

                {/* TAB 3: SAVED SEARCHES */}
                {activeTab === "saved-searches" && canViewSavedSearches && (
                  <div className="space-y-3">
                    {isLoadingSavedSearches && savedSearches.length === 0 ? (
                      <SavedSearchesListSkeleton />
                    ) : savedSearches.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center font-sans">
                        <div className="mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                          <Bookmark className="size-5" />
                        </div>
                        <p className="text-base font-medium text-[var(--lp-fg)]">
                          {t("noSavedSearches")}
                        </p>
                        <p className="mx-auto mt-1.5 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                          {t("noSavedSearchesDesc")}
                        </p>
                      </div>
                    ) : (
                      savedSearches.map((item) => {
                        const sp = (item.searchParams ?? {}) as Record<
                          string,
                          unknown
                        >;
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col justify-between gap-4 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 font-sans transition-colors hover:border-[var(--lp-accent)] sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0 flex-1 space-y-2">
                              <h3
                                onClick={() => applySavedSearch(item)}
                                className="cursor-pointer truncate text-sm font-semibold text-[var(--lp-fg)] transition-colors hover:text-[var(--lp-accent)]"
                              >
                                {item.name}
                              </h3>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                {Boolean(sp.q || sp.keyword) && (
                                  <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--lp-fg-sub)]">
                                    Keyword: {String(sp.q || sp.keyword)}
                                  </span>
                                )}
                                {Boolean(sp.category) && (
                                  <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--lp-fg-sub)]">
                                    Category: {String(sp.category)}
                                  </span>
                                )}
                                {Boolean(sp.budget) && (
                                  <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--lp-fg-sub)]">
                                    Budget: {String(sp.budget)}
                                  </span>
                                )}
                                {Boolean(sp.time) && (
                                  <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--lp-fg-sub)]">
                                    Time: {String(sp.time)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {canViewSavedSearchDetail && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setViewingSavedSearch(item)}
                                  className="h-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent px-3.5 text-xs font-medium shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                                >
                                  {tSaved("viewDetails")}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                onClick={() => applySavedSearch(item)}
                                className="h-8 cursor-pointer rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-4 text-xs font-medium text-[var(--lp-inv-fg)] shadow-none hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
                              >
                                {t("searchPage.search")}
                              </Button>
                              {canDeleteSavedSearch && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeletingSavedSearch(item)}
                                  className="size-8 cursor-pointer rounded-none border border-transparent text-[var(--lp-fg-muted)] hover:border-[var(--lp-error)]/30 hover:bg-[var(--lp-error)]/8 hover:text-[var(--lp-error)]"
                                  title={tSaved("delete")}
                                  aria-label={tSaved("deleteAria", {
                                    name: item.name,
                                  })}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* TAB 4: SAVED JOBS */}
                {activeTab === "saved-jobs" && (
                  <div className="space-y-4">
                    {!canViewBookmarks ? (
                      <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center font-sans">
                        <div className="mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                          <Bookmark className="size-5" />
                        </div>
                        <p className="text-base font-medium text-[var(--lp-fg)]">
                          {tBookmark("viewListAccessDenied")}
                        </p>
                      </div>
                    ) : bookmarkedJobs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center font-sans">
                        <div className="mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                          <Bookmark className="size-5" />
                        </div>
                        <p className="text-base font-medium text-[var(--lp-fg)]">
                          {t("noSavedJobs")}
                        </p>
                        <p className="mx-auto mt-1.5 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                          {t("noSavedJobsDesc")}
                        </p>
                      </div>
                    ) : (
                      bookmarkedJobs.map((job, index) => (
                        <JobCard
                          key={`saved-${job.id}`}
                          job={job}
                          index={index}
                          jobBaseUrl={jobBaseUrl}
                          filterBasePath={effectiveBasePath}
                          canBookmark={canRemoveBookmark}
                          isBookmarked={true}
                          isBookmarkPending={pendingBookmarkSlug === job.slug}
                          onToggleBookmark={toggleBookmark}
                          variant="editorial"
                        />
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Profile & KYC Sidebar */}
              <HomeProfileSidebar user={user ?? null} />
            </div>
          </div>
        </div>
      </main>

      {!embedded && <Footer variant="landing" />}

      {/* Recommendation Explanation Modal */}
      <RecommendationExplanationDialog
        open={explanationModal.open}
        onOpenChange={(open) =>
          setExplanationModal((prev) => ({ ...prev, open }))
        }
        recommendationId={explanationModal.recommendationId}
        jobTitle={explanationModal.jobTitle}
        components={explanationModal.components}
        matchScore={explanationModal.matchScore}
      />

      {/* Saved Search Detail Popup */}
      <SavedSearchDetailDialog
        savedSearch={viewingSavedSearch}
        open={Boolean(viewingSavedSearch)}
        onOpenChange={(nextOpen) => !nextOpen && setViewingSavedSearch(null)}
        categories={initialCategories}
        onApply={applySavedSearch}
      />

      {/* Delete Saved Search Confirmation Dialog */}
      {deletingSavedSearch && (
        <Dialog
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen && !isDeletingSavedSearch) {
              setDeletingSavedSearch(null);
            }
          }}
        >
          <DialogContent className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] p-6 font-sans shadow-2xl sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-base font-medium tracking-[-0.02em] text-[var(--lp-fg)]">
                {tSaved("deleteTitle")}
              </DialogTitle>
              <DialogDescription className="text-xs text-[var(--lp-fg-muted)]">
                {tSaved("deleteHint", { name: deletingSavedSearch.name })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-3 flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 cursor-pointer rounded-none border-[var(--lp-ring)] text-xs shadow-none"
                disabled={isDeletingSavedSearch}
                onClick={() => setDeletingSavedSearch(null)}
              >
                {tSaved("cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-9 cursor-pointer rounded-none bg-[#e7000b] text-xs font-medium text-white shadow-none hover:bg-[#c80009]"
                disabled={isDeletingSavedSearch}
                onClick={() => void handleConfirmDeleteSavedSearch()}
              >
                {isDeletingSavedSearch ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    {tSaved("deleting")}
                  </>
                ) : (
                  tSaved("delete")
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
