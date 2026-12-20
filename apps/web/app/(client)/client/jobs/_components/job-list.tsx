"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import "@/app/components/home-landing.css";
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  CheckCircle2,
  Edit2,
  Ellipsis,
  Eye,
  Inbox,
  Loader2,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from "@/components/icons";

import { accountProfileApi } from "@/apiRequests/account-profile";
import jobApiRequest from "@/apiRequests/job";
import { ApiFail } from "@/lib/http";
import { useActionPermission } from "@/hooks/use-action-permission";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/shadcn/dropdown-menu";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { VerificationStatus, type JobType } from "@shared/types";

import { JobPagination } from "@/app/(freelancer)/_components/job-pagination";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { JobCardSkeletonList } from "./job-list-skeleton";
import { PostJobForm } from "./post-job-form";

type JobListProps = {
  initialJobs: JobType[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  overviewCounts?: {
    open: number;
    inProgress: number;
    completed: number;
    draft: number;
    expired?: number;
  };
  initialSearch?: string;
  initialStatus?: string;
  isIdentityVerified?: boolean;
};

type TabFilterType =
  | "ALL"
  | "OPEN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CLOSED"
  | "EXPIRED"
  | "DRAFT";

export function JobList({
  initialJobs,
  pagination,
  overviewCounts,
  initialSearch = "",
  initialStatus,
  isIdentityVerified = true,
}: JobListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("jobsList");
  const format = useFormatter();

  const formatRelativeDays = (dateInput: Date | string | null): string => {
    if (!dateInput) return t("relativeJustNow");
    const date = new Date(dateInput);
    const now = new Date();
    const diffDays = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays <= 0) return t("relativeToday");
    if (diffDays === 1) return t("relativeOneDayAgo");
    return t("relativeDaysAgo", { count: diffDays });
  };
  const { can, isLoading: isPermissionLoading } = useActionPermission();

  const canViewList = can("GET", "/api/manage-jobs");
  const canCreate = can("POST", "/api/manage-jobs");
  const canDelete = can("DELETE", "/api/manage-jobs/:id");
  const canPublish = can("PATCH", "/api/manage-jobs/:id/publish");
  const canClose = can("PATCH", "/api/manage-jobs/:id/close");
  const canReopen = can("PATCH", "/api/manage-jobs/:id/reopen");

  const [jobs, setJobs] = useState<JobType[]>(initialJobs);
  const [paginationState, setPaginationState] = useState(pagination);
  const [activeTab, setActiveTab] = useState<TabFilterType>(
    (initialStatus as TabFilterType) || "ALL",
  );
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [isSearching, setIsSearching] = useState(false);
  const [bookmarkedJobIds, setBookmarkedJobIds] = useState<Set<number>>(
    new Set(),
  );

  const isFirstMount = useRef(true);
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  const limitRef = useRef(pagination.limit);
  limitRef.current = paginationState.limit;

  // Giữ jobs và pagination đồng bộ khi initialJobs/pagination từ server thay đổi
  useEffect(() => {
    setJobs(initialJobs);
  }, [initialJobs]);

  useEffect(() => {
    setPaginationState(pagination);
  }, [pagination]);

  // Debounce 400ms: reset timer khi người dùng tiếp tục gõ phím
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isDebouncing = searchQuery !== debouncedSearch;
  const isBusy = isDebouncing || isSearching;

  // Khi debouncedSearch hoặc activeTab thay đổi: gọi API và cập nhật URL
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    const trimmed = debouncedSearch.trim();
    const currentSearch = searchParamsRef.current.get("search") || "";

    // 1. Cập nhật query param trên URL
    if (trimmed !== currentSearch) {
      const params = new URLSearchParams(searchParamsRef.current.toString());
      if (trimmed) {
        params.set("search", trimmed);
      } else {
        params.delete("search");
      }
      params.delete("page");
      router.replace(`?${params.toString()}`, { scroll: false });
    }

    // 2. Gọi trực tiếp API getClientJobs với debounce 400ms để hiển thị kết quả và Network tab
    let isCancelled = false;
    const fetchJobs = async () => {
      setIsSearching(true);
      try {
        const res = await jobApiRequest.getClientJobs({
          search: trimmed || undefined,
          status: activeTab !== "ALL" ? activeTab : undefined,
          page: 1,
          limit: limitRef.current,
        });
        if (!isCancelled && res.data) {
          setJobs(res.data.data);
          if (res.data.pagination) {
            setPaginationState(res.data.pagination);
          }
        }
      } catch (error) {
        console.error("Lỗi tìm kiếm công việc:", error);
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    };

    void fetchJobs();

    return () => {
      isCancelled = true;
    };
  }, [debouncedSearch, activeTab, router]);

  const handleTabChange = (tab: TabFilterType) => {
    if (tab === activeTab) return;
    setIsSearching(true);
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "ALL") {
      params.delete("status");
    } else {
      params.set("status", tab);
    }
    params.delete("page");
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handlePageChange = async (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(newPage));
    router.replace(`?${params.toString()}`, { scroll: false });

    setIsSearching(true);
    try {
      const res = await jobApiRequest.getClientJobs({
        search: debouncedSearch.trim() || undefined,
        status: activeTab !== "ALL" ? activeTab : undefined,
        page: newPage,
        limit: paginationState.limit,
      });
      if (res.data) {
        setJobs(res.data.data);
        if (res.data.pagination) {
          setPaginationState(res.data.pagination);
        }
      }
    } catch (err) {
      console.error("Lỗi chuyển trang:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handlePageSizeChange = async (newLimit: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("limit", String(newLimit));
    params.set("page", "1");
    router.replace(`?${params.toString()}`, { scroll: false });

    setIsSearching(true);
    try {
      const res = await jobApiRequest.getClientJobs({
        search: debouncedSearch.trim() || undefined,
        status: activeTab !== "ALL" ? activeTab : undefined,
        page: 1,
        limit: newLimit,
      });
      if (res.data) {
        setJobs(res.data.data);
        if (res.data.pagination) {
          setPaginationState(res.data.pagination);
        }
      }
    } catch (err) {
      console.error("Lỗi đổi số lượng hiển thị:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobType | null>(null);
  const [pendingDeleteJobId, setPendingDeleteJobId] = useState<number | null>(
    null,
  );
  const [pendingPublishJobId, setPendingPublishJobId] = useState<number | null>(
    null,
  );
  const [isPublishing, setIsPublishing] = useState(false);
  const [pendingCloseJobId, setPendingCloseJobId] = useState<number | null>(
    null,
  );
  const [isClosing, setIsClosing] = useState(false);
  const [pendingReopenJobId, setPendingReopenJobId] = useState<number | null>(
    null,
  );
  const [isReopening, setIsReopening] = useState(false);
  const [isKYCDialogOpen, setIsKYCDialogOpen] = useState(false);
  const [isCheckingKyc, setIsCheckingKyc] = useState(false);

  const ensureClientIdentityVerified = async () => {
    if (isCheckingKyc) return false;
    setIsCheckingKyc(true);
    try {
      const status = await accountProfileApi.getIdentityStatus();
      if (status.data?.status !== VerificationStatus.APPROVED) {
        setIsKYCDialogOpen(true);
        return false;
      }
      return true;
    } catch {
      // Fail-open nếu backend lỗi; API vẫn chặn ở server.
      return true;
    } finally {
      setIsCheckingKyc(false);
    }
  };

  const handleCreateJobClick = async () => {
    const verified = await ensureClientIdentityVerified();
    if (!verified) return;
    router.push("/client/jobs/new");
  };

  const handlePublishJobClick = async (jobId: number) => {
    const verified = await ensureClientIdentityVerified();
    if (!verified) return;
    setPendingPublishJobId(jobId);
  };

  const handleReopenJobClick = async (jobId: number) => {
    const verified = await ensureClientIdentityVerified();
    if (!verified) return;
    setPendingReopenJobId(jobId);
  };

  const toggleBookmark = (jobId: number) => {
    setBookmarkedJobIds((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setIsSearching(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("search");
    params.delete("page");
    router.replace(`?${params.toString()}`, { scroll: false });

    if (debouncedSearch === "") {
      void jobApiRequest
        .getClientJobs({
          status: activeTab !== "ALL" ? activeTab : undefined,
          page: 1,
          limit: paginationState.limit,
        })
        .then((res) => {
          if (res.data) {
            setJobs(res.data.data);
            if (res.data.pagination) setPaginationState(res.data.pagination);
          }
        })
        .finally(() => {
          setIsSearching(false);
        });
    }
  };

  const draftCount = overviewCounts?.draft ?? 0;
  const openCount = overviewCounts?.open ?? 0;
  const inProgressCount = overviewCounts?.inProgress ?? 0;
  const completedCount = overviewCounts?.completed ?? 0;
  const expiredCount = overviewCounts?.expired ?? 0;

  const [isExpiredNoticeVisible, setIsExpiredNoticeVisible] = useState(false);

  const dismissExpiredNotice = () => {
    setIsExpiredNoticeVisible(false);
    try {
      sessionStorage.setItem(
        "frevia:dismissed-expired-jobs-count",
        String(expiredCount),
      );
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  };

  useEffect(() => {
    if (expiredCount <= 0 || activeTab === "EXPIRED") {
      setIsExpiredNoticeVisible(false);
      return;
    }

    let dismissedCount = 0;
    try {
      dismissedCount = Number(
        sessionStorage.getItem("frevia:dismissed-expired-jobs-count") ?? "0",
      );
    } catch {
      dismissedCount = 0;
    }

    if (Number.isFinite(dismissedCount) && dismissedCount >= expiredCount) {
      setIsExpiredNoticeVisible(false);
      return;
    }

    setIsExpiredNoticeVisible(true);
    const timer = setTimeout(() => {
      setIsExpiredNoticeVisible(false);
      try {
        sessionStorage.setItem(
          "frevia:dismissed-expired-jobs-count",
          String(expiredCount),
        );
      } catch {
        // Ignore storage errors.
      }
    }, 10_000);

    return () => clearTimeout(timer);
  }, [expiredCount, activeTab]);

  // Filtered jobs based on tab and search
  const filteredJobs = useMemo(() => {
    let list = jobs;

    if (activeTab === "DRAFT") {
      list = list.filter((j) => j.status === "DRAFT");
    } else if (activeTab === "OPEN") {
      list = list.filter((j) => j.status === "OPEN");
    } else if (activeTab === "IN_PROGRESS") {
      list = list.filter((j) => j.status === "IN_PROGRESS");
    } else if (activeTab === "COMPLETED") {
      list = list.filter((j) => j.status === "COMPLETED");
    } else if (activeTab === "EXPIRED") {
      list = list.filter((j) => j.status === "EXPIRED");
    } else if (activeTab === "CLOSED") {
      list = list.filter(
        (j) => j.status === "CLOSED" || j.status === "CANCELLED",
      );
    }

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase().trim();
      list = list.filter((j) => j.title.toLowerCase().includes(q));
    }

    return list;
  }, [jobs, activeTab, debouncedSearch]);

  const saveJob = (saved: JobType) => {
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
    setEditingJob(null);
  };

  const confirmPublishJob = async () => {
    if (!pendingPublishJobId) return;
    if (!canPublish) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    setIsPublishing(true);
    try {
      const response = await jobApiRequest.publishJob(pendingPublishJobId);
      if (!response.success) throw new Error();
      setJobs((current) =>
        current.map((job) =>
          job.id === pendingPublishJobId ? { ...job, status: "OPEN" } : job,
        ),
      );
      toastSuccess({ message: t("published") });
      setPendingPublishJobId(null);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiFail && error.status === 403) {
        const status = await accountProfileApi
          .getIdentityStatus()
          .catch(() => null);
        if (status && status.data?.status !== VerificationStatus.APPROVED) {
          setPendingPublishJobId(null);
          setIsKYCDialogOpen(true);
          return;
        }
      }
      const message =
        error instanceof ApiFail
          ? (error.response?.error?.message ?? error.message)
          : t("publishFailed");
      toastError({ message: message || t("publishFailed") });
    } finally {
      setIsPublishing(false);
    }
  };

  const confirmCloseJob = async () => {
    if (!pendingCloseJobId) return;
    if (!canClose) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    const id = pendingCloseJobId;
    setIsClosing(true);
    try {
      const response = await jobApiRequest.closeJob(id);
      if (!response.success) throw new Error();
      setJobs((current) =>
        current.map((job) =>
          job.id === id ? { ...job, status: "CLOSED" } : job,
        ),
      );
      toastSuccess({ message: t("closed") });
      setPendingCloseJobId(null);
      router.refresh();
    } catch {
      toastError({ message: t("closeFailed") });
    } finally {
      setIsClosing(false);
    }
  };

  const confirmReopenJob = async () => {
    if (!pendingReopenJobId) return;
    if (!canReopen) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    const id = pendingReopenJobId;
    setIsReopening(true);
    try {
      const response = await jobApiRequest.reopenJob(id);
      if (!response.success) throw new Error();
      setJobs((current) =>
        current.map((job) => (job.id === id ? { ...job, status: "OPEN" } : job)),
      );
      toastSuccess({ message: t("reopened") });
      setPendingReopenJobId(null);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiFail && error.status === 403) {
        const status = await accountProfileApi
          .getIdentityStatus()
          .catch(() => null);
        if (status && status.data?.status !== VerificationStatus.APPROVED) {
          setPendingReopenJobId(null);
          setIsKYCDialogOpen(true);
          return;
        }
      }
      toastError({ message: t("reopenFailed") });
    } finally {
      setIsReopening(false);
    }
  };

  const deleteJob = async () => {
    if (pendingDeleteJobId === null) return;
    const id = pendingDeleteJobId;
    setPendingDeleteJobId(null);
    if (!canDelete) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    try {
      await jobApiRequest.deleteJob(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
      toastSuccess({ message: t("deleted") });
      router.refresh();
    } catch {
      toastError({ message: t("deleteFailed") });
    }
  };

  if (!isPermissionLoading && !canViewList) {
    return (
      <div className="frevia-landing min-h-full bg-[var(--lp-bg)] p-6 font-sans text-[var(--lp-fg)] sm:p-10">
        <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-12 text-center text-[var(--lp-fg-muted)]">
          <Briefcase className="mx-auto mb-4 size-12 text-[var(--lp-fg-muted)]/60" />
          <h2 className="mb-1 text-lg font-semibold text-[var(--lp-fg)]">
            {t("accessDenied")}
          </h2>
        </div>
      </div>
    );
  }

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      {/* ── Top Header Bar ── */}
      <DashboardPageHeader
        title={t("managePostedJobs")}
        description={t("managePostedJobsSubtitle")}
        actions={
          <>
            {/* Kho bản nháp button */}
            <Button
              type="button"
              variant={activeTab === "DRAFT" ? "secondary" : "outline"}
              onClick={() =>
                handleTabChange(activeTab === "DRAFT" ? "ALL" : "DRAFT")
              }
              className="h-9 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] hover:bg-[var(--lp-surface)]"
            >
              <Inbox className="mr-1.5 size-4 text-[var(--lp-fg-muted)]" />
              <span>{t("draftBox", { count: draftCount })}</span>
            </Button>

            {/* + Đăng việc mới button */}
            {canCreate && (
              <Button
                type="button"
                disabled={isCheckingKyc}
                onClick={() => void handleCreateJobClick()}
                className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              >
                {isCheckingKyc ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 size-4" />
                )}
                <span>{t("postNewJob")}</span>
              </Button>
            )}
          </>
        }
      />

      <div className="mx-auto max-w-[1440px] px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-8 lg:px-10">

        {/* ── Early KYC Notice (before user clicks Post New Job) ── */}
        {!isIdentityVerified && (
          <div className="mb-6 flex flex-col justify-between gap-3 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/8 px-4 py-3 text-xs sm:flex-row sm:items-center dark:border-[#388efa]/35 dark:bg-[#388efa]/10">
            <div className="space-y-0.5">
              <p className="font-semibold text-[var(--lp-fg)]">
                {t("kycDialog.title")}
              </p>
              <p className="text-[var(--lp-fg-sub)]">
                {t("kycDialog.description")}
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="h-8 shrink-0 cursor-pointer self-start rounded-none border border-[#090a0c] bg-[#090a0c] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white sm:self-auto dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              <Link href="/client/profile?tab=identity">
                {t("kycDialog.confirm")}
              </Link>
            </Button>
          </div>
        )}

        {/* ── 3 Overview Statistics Cards (Clean, no decorative icons) ── */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              {t("statActive")}
            </span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tabular-nums text-[var(--lp-fg)] sm:text-3xl">
                {openCount < 10 ? `0${openCount}` : openCount}
              </span>
              <span className="text-xs text-[var(--lp-fg-muted)]">
                {t("statActiveUnit")}
              </span>
            </div>
          </div>

          <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              {t("statInProgress")}
            </span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tabular-nums text-[var(--lp-fg)] sm:text-3xl">
                {inProgressCount < 10 ? `0${inProgressCount}` : inProgressCount}
              </span>
              <span className="text-xs text-[var(--lp-fg-muted)]">
                {t("statInProgressUnit")}
              </span>
            </div>
          </div>

          <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              {t("statCompleted")}
            </span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tabular-nums text-[var(--lp-fg)] sm:text-3xl">
                {completedCount < 10 ? `0${completedCount}` : completedCount}
              </span>
              <span className="text-xs text-[var(--lp-fg-muted)]">
                {t("statCompletedUnit")}
              </span>
            </div>
          </div>
        </div>

        {/* ── Expired Jobs Notice (when Client opens My Jobs) ── */}
        {isExpiredNoticeVisible && (
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-4 py-3 text-xs sm:flex-row sm:items-center">
            <p className="text-[var(--lp-fg)]">
              {t("expiredJobsNotice", { count: expiredCount })}
            </p>
            <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  dismissExpiredNotice();
                  handleTabChange("EXPIRED");
                }}
                className="h-8 cursor-pointer rounded-none border-[var(--lp-ring)] px-3 font-mono text-[11px] font-medium uppercase tracking-[0.05em]"
              >
                {t("viewExpiredJobs")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Dismiss expired jobs notice"
                onClick={dismissExpiredNotice}
                className="size-8 cursor-pointer rounded-none text-[var(--lp-fg-muted)] hover:bg-[var(--lp-bg)] hover:text-[var(--lp-fg)]"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        )}

        {/* ── Tabs & Search Filter Row ── */}
        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-b border-[var(--lp-ring)] pb-3 lg:flex-row lg:items-center">
          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL" as const, label: t("tabAll") },
              { id: "OPEN" as const, label: t("tabOpen") },
              { id: "IN_PROGRESS" as const, label: t("tabInProgress") },
              { id: "COMPLETED" as const, label: t("tabCompleted") },
              { id: "CLOSED" as const, label: t("tabClosed") },
              { id: "EXPIRED" as const, label: t("tabExpired") },
              { id: "DRAFT" as const, label: t("tabDraft") },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`shrink-0 cursor-pointer rounded-none px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.05em] transition-colors ${
                    isActive
                      ? "bg-[#090a0c] font-semibold text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                      : "font-medium text-[var(--lp-fg-muted)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-fg)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative min-w-[240px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("searchJobsPlaceholder")}
              className="w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] py-1.5 pr-8 pl-9 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none"
            />
            {isBusy ? (
              <div className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2">
                <Loader2 className="size-3.5 animate-spin text-[var(--lp-fg-muted)]" />
              </div>
            ) : searchQuery ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-0.5 text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                title={t("clearSearch")}
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* ── Job Cards List ── */}
        <div className="mt-5 space-y-3" aria-busy={isBusy}>
          {isBusy ? (
            <JobCardSkeletonList />
          ) : filteredJobs.length === 0 ? (
            <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] py-14 text-center text-[var(--lp-fg-muted)]">
              <Briefcase className="mx-auto mb-3 size-10 text-[var(--lp-fg-muted)]/40" />
              <h3 className="mb-1 text-sm font-semibold text-[var(--lp-fg)]">
                {t("noJobsTitle")}
              </h3>
              <p className="mx-auto max-w-sm text-xs text-[var(--lp-fg-muted)]">
                {t("noJobsHint")}
              </p>
            </div>
          ) : (
            filteredJobs.map((job) => {
              const isOpen = job.status === "OPEN";
              const isDraft = job.status === "DRAFT";
              const isInProgress = job.status === "IN_PROGRESS";
              const isCompleted = job.status === "COMPLETED";
              const isClosed =
                job.status === "CLOSED" ||
                job.status === "EXPIRED" ||
                job.status === "CANCELLED";

              const isBookmarked = bookmarkedJobIds.has(job.id);
              const relativeDate = formatRelativeDays(job.createdAt);

              const statusTextColor =
                isOpen || isInProgress
                  ? "text-[#0069D3] dark:text-blue-400"
                  : isCompleted
                    ? "text-foreground"
                    : job.status === "CANCELLED"
                      ? "text-destructive"
                      : "text-muted-foreground";

              const statusText = isOpen
                ? t("statusOpen")
                : isInProgress
                  ? t("statusInProgress")
                  : isDraft
                    ? t("statusDraft")
                    : isCompleted
                      ? t("statusCompleted")
                      : job.status === "EXPIRED"
                        ? t("statusExpired")
                        : job.status === "CANCELLED"
                          ? t("statusCancelled")
                          : t("statusClosed");

              const formattedBudget =
                job.budgetMin && job.budgetMax && job.budgetMin !== job.budgetMax
                  ? `$${Number(job.budgetMin).toLocaleString()} - $${Number(job.budgetMax).toLocaleString()}`
                  : job.budgetMax
                    ? `$${Number(job.budgetMax).toLocaleString()}`
                    : job.budgetMin
                      ? `$${Number(job.budgetMin).toLocaleString()}`
                      : t("budgetNegotiable");

              const proposalsCount = job.proposalsCount ?? 0;
              const isEditable =
                job.status !== "IN_PROGRESS" && job.status !== "COMPLETED";

              return (
                <div
                  key={job.id}
                  className="space-y-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 transition-colors hover:border-[var(--lp-accent)]"
                >
                  {/* Top Status & Code Header Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-[var(--lp-fg-muted)]">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.06em] ${statusTextColor}`}
                      >
                        <span className="size-1.5 rounded-none bg-current" />
                        <span>{statusText}</span>
                      </span>
                      <span className="opacity-40">•</span>
                      <span>{t("jobCodeLabel", { code: job.id })}</span>
                      <span className="opacity-40">•</span>
                      <span>{t("postedDaysAgo", { days: relativeDate })}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => toggleBookmark(job.id)}
                        className="size-8 cursor-pointer rounded-none text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                      >
                        {isBookmarked ? (
                          <BookmarkCheck className="size-4 text-[var(--lp-accent)]" />
                        ) : (
                          <Bookmark className="size-4" />
                        )}
                      </Button>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 cursor-pointer rounded-none text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                          >
                            <Ellipsis className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-48 rounded-none border-[#090a0c]/15 bg-[#ffffff] p-1 dark:border-white/12 dark:bg-[#121416]"
                        >
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/client/jobs/${job.id}`}
                              className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                            >
                              <Eye className="size-3.5" />
                              <span>{t("viewDetail")}</span>
                            </Link>
                          </DropdownMenuItem>

                          {isDraft && canPublish && (
                            <DropdownMenuItem
                              onClick={() => void handlePublishJobClick(job.id)}
                              className="flex items-center gap-2 text-xs font-medium text-[#0069D3] cursor-pointer"
                            >
                              <TrendingUp className="size-3.5" />
                              <span>{t("publish")}</span>
                            </DropdownMenuItem>
                          )}

                          {isOpen && canClose && (
                            <DropdownMenuItem
                              onClick={() => setPendingCloseJobId(job.id)}
                              className="flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer"
                            >
                              <XCircle className="size-3.5" />
                              <span>{t("close")}</span>
                            </DropdownMenuItem>
                          )}

                          {isClosed && canReopen && (
                            <DropdownMenuItem
                              onClick={() => void handleReopenJobClick(job.id)}
                              className="flex items-center gap-2 text-xs font-medium text-[#0069D3] cursor-pointer"
                            >
                              <CheckCircle2 className="size-3.5" />
                              <span>{t("reopen")}</span>
                            </DropdownMenuItem>
                          )}

                          {isEditable && (
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingJob(job);
                                setIsFormOpen(true);
                              }}
                              className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                            >
                              <Edit2 className="size-3.5" />
                              <span>{t("edit")}</span>
                            </DropdownMenuItem>
                          )}

                          {job.status !== "IN_PROGRESS" && canDelete && (
                            <DropdownMenuItem
                              onClick={() => setPendingDeleteJobId(job.id)}
                              className="flex items-center gap-2 text-xs font-medium text-destructive cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                              <span>{t("delete")}</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Job Title */}
                  <div>
                    <Link
                      href={`/client/jobs/${job.id}`}
                      className="text-base sm:text-lg font-semibold text-foreground hover:text-[#0069D3] leading-snug line-clamp-2"
                    >
                      {job.title}
                    </Link>
                  </div>

                  {/* Clean Inline Meta Info (No decorative icons) */}
                  <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {t("fixedPriceLabel", { price: formattedBudget })}
                    </span>
                    <span className="text-muted-foreground/40">•</span>
                    <span>
                      {job.hiringType === "SINGLE"
                        ? t("hiringSingle")
                        : t("hiringMultiple", {
                            count: job.positionsRequired || 1,
                          })}
                    </span>
                    {job.deadline && (
                      <>
                        <span className="text-muted-foreground/40">•</span>
                        <span>
                          {t("deadlineLabel", {
                            date: format.dateTime(new Date(job.deadline), {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }),
                          })}
                        </span>
                      </>
                    )}
                    {job.expiryDate && (
                      <>
                        <span className="text-muted-foreground/40">•</span>
                        <span>
                          {t("expiryLabel", {
                            date: format.dateTime(new Date(job.expiryDate), {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }),
                          })}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Description Snippet */}
                  {job.description ? (
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2">
                      {job.description.replace(/<[^>]+>/g, "")}
                    </p>
                  ) : null}

                  {/* Bottom Row: Skills & Action Buttons */}
                  <div className="flex flex-col justify-between gap-3 border-t border-[var(--lp-ring)] pt-2 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {job.skills && job.skills.length > 0
                        ? job.skills.map((s, idx) => (
                            <span
                              key={idx}
                              className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--lp-fg-sub)]"
                            >
                              {s.skill.name}
                            </span>
                          ))
                        : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        variant={proposalsCount > 0 ? "outline" : "default"}
                        size="sm"
                        asChild
                        className={
                          proposalsCount > 0
                            ? "h-8 cursor-pointer rounded-none border-[var(--lp-ring)] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em]"
                            : "h-8 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                        }
                      >
                        <Link href={`/client/jobs/${job.id}`}>
                          <span>{t("viewDetail")}</span>
                        </Link>
                      </Button>

                      {isDraft && canPublish && (
                        <Button
                          size="sm"
                          onClick={() => void handlePublishJobClick(job.id)}
                          className="h-8 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                        >
                          <span>{t("publish")}</span>
                        </Button>
                      )}

                      {proposalsCount > 0 && (
                        <Button
                          size="sm"
                          asChild
                          className="h-8 cursor-pointer rounded-none border border-[#0069d3] bg-[#0069d3] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-white hover:bg-[#005bb8] dark:border-[#388efa] dark:bg-[#388efa] dark:text-[#090a0c]"
                        >
                          <Link href={`/client/jobs/${job.id}/proposals`}>
                            <span>
                              {t("viewProposalsCount", {
                                count: proposalsCount,
                              })}
                            </span>
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <JobPagination
          currentPage={paginationState.page}
          totalPages={paginationState.totalPages}
          totalResults={paginationState.total}
          pageSize={paginationState.limit}
          onPageChange={(newPage) => void handlePageChange(newPage)}
          onPageSizeChange={(newLimit) => void handlePageSizeChange(newLimit)}
          isLoading={isBusy}
        />
      </div>

      {/* Edit Post Job Dialog */}
      {isFormOpen && (
        <PostJobForm
          job={editingJob ?? undefined}
          open={isFormOpen}
          onOpenChange={(open) => {
            setIsFormOpen(open);
            if (!open) setEditingJob(null);
          }}
          onSaved={saveJob}
        />
      )}

      {/* Delete Job Confirmation */}
      <AlertDialog
        open={pendingDeleteJobId !== null}
        onOpenChange={(open) => !open && setPendingDeleteJobId(null)}
      >
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("deleteHint")}</AlertDialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15">
              {t("cancel")}
            </AlertDialogCancel>
            <Button
              variant="destructive"
              className="cursor-pointer rounded-none bg-red-600 font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-red-700"
              onClick={() => void deleteJob()}
            >
              {t("deleteJob")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Publish Job Confirmation */}
      <AlertDialog
        open={pendingPublishJobId !== null}
        onOpenChange={(open) => !open && setPendingPublishJobId(null)}
      >
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogTitle>{t("publishConfirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("publishConfirmDesc")}
          </AlertDialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15">
              {t("cancel")}
            </AlertDialogCancel>
            <Button
              disabled={isPublishing}
              className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={() => void confirmPublishJob()}
            >
              {isPublishing ? t("publishing") : t("confirmPublish")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Close Job Confirmation */}
      <AlertDialog
        open={pendingCloseJobId !== null}
        onOpenChange={(open) => !open && setPendingCloseJobId(null)}
      >
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogTitle>{t("closeConfirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("closeConfirmDesc")}</AlertDialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15">
              {t("cancel")}
            </AlertDialogCancel>
            <Button
              disabled={isClosing}
              variant="outline"
              className="cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              onClick={() => void confirmCloseJob()}
            >
              {isClosing ? t("closing") : t("confirmClose")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reopen Job Confirmation */}
      <AlertDialog
        open={pendingReopenJobId !== null}
        onOpenChange={(open) => !open && setPendingReopenJobId(null)}
      >
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogTitle>{t("reopenConfirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("reopenConfirmDesc")}
          </AlertDialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15">
              {t("cancel")}
            </AlertDialogCancel>
            <Button
              disabled={isReopening}
              className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={() => void confirmReopenJob()}
            >
              {isReopening ? t("reopening") : t("confirmReopen")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* KYC Verification Required */}
      <AlertDialog open={isKYCDialogOpen} onOpenChange={setIsKYCDialogOpen}>
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogTitle>{t("kycDialog.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("kycDialog.description")}
          </AlertDialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15">
              {t("kycDialog.cancel")}
            </AlertDialogCancel>
            <Button
              className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={() => {
                setIsKYCDialogOpen(false);
                router.push("/client/profile?tab=identity");
              }}
            >
              {t("kycDialog.confirm")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
