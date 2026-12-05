"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CalendarDays,
  Clock,
  Loader2,
  MessageSquare,
} from "@/components/icons";
import {
  ShieldCheck,
  Briefcase,
  DollarSign,
  Tag,
  Users,
} from "lucide-react";

import { accountProfileApi } from "@/apiRequests/account-profile";
import jobApiRequest from "@/apiRequests/job";
import { proposalApiRequest } from "@/apiRequests/proposal";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Footer } from "@/components/footer";
import { Header, type UserRole } from "@/components/header";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { getBookmarkErrorMessage } from "@/lib/utils";
import {
  VerificationStatus,
  type JobType,
  type ProposalType,
  type ViewJobDetailResType,
} from "@shared/types";
import { ProposalDialog } from "./proposal-dialog";
import { ClientProfileSheet } from "../../../_components/client-profile-sheet";
import "@/app/components/home-landing.css";

type JobDetailContentProps = {
  job: ViewJobDetailResType;
  role: UserRole;
  initialIsBookmarked: boolean;
  relatedJobs?: JobType[];
  relatedSkill?: string;
  existingProposal: ProposalType | null;
  embedded?: boolean;
  basePath?: string;
  currentUserId?: number;
};

function looksLikeHtml(value: string) {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function getDeadlineUrgencyKind(
  deadline: string | Date | null,
): "passed" | "soon" | null {
  if (!deadline) return null;

  const hoursUntil =
    (new Date(deadline).getTime() - Date.now()) / (60 * 60 * 1000);

  if (hoursUntil < 0) return "passed";
  if (hoursUntil <= 72) return "soon";

  return null;
}

function isPast(value: string | Date | null) {
  return value !== null && new Date(value).getTime() <= Date.now();
}

const proposalStatusStyles: Record<string, string> = {
  DRAFT: "bg-slate-500/10 text-slate-700 dark:text-slate-200",
  SUBMITTED: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  HIRED: "bg-blue-50 text-[#0069D3] dark:bg-blue-950/60 dark:text-blue-300",
  REJECTED: "bg-destructive/10 text-destructive",
  WITHDRAWN: "bg-zinc-500/10 text-zinc-600",
  EXPIRED: "bg-slate-500/10 text-slate-500 dark:text-slate-400",
};

function JobDescription({ description }: { description: string | null }) {
  const t = useTranslations("jobDetail");

  if (!description) {
    return (
      <p className="mt-2 max-w-prose text-sm sm:text-base leading-relaxed text-muted-foreground">
        {t("noDescription")}
      </p>
    );
  }

  if (looksLikeHtml(description)) {
    return (
      <div
        className="job-description max-w-none text-sm sm:text-base leading-relaxed text-foreground/90 [&_a]:text-[#0069D3] [&_a]:underline hover:[&_a]:text-[#005bb8] [&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:font-semibold [&_li]:my-1.5 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-4 [&_p:last-child]:mb-0 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-5"
        dangerouslySetInnerHTML={{ __html: description }}
      />
    );
  }

  return (
    <p className="whitespace-pre-wrap text-sm sm:text-base leading-relaxed text-foreground/90">
      {description}
    </p>
  );
}

export function JobDetailContent({
  job,
  role,
  initialIsBookmarked,
  relatedJobs = [],
  relatedSkill,
  existingProposal,
  embedded = false,
  basePath = "/freelancer/find-work",
  currentUserId,
}: JobDetailContentProps) {
  const router = useRouter();
  const t = useTranslations("jobDetail");
  const tStatus = useTranslations("jobStatus");
  const tProposalStatus = useTranslations("proposalStatus");
  const tBudgetType = useTranslations("jobBudgetType");
  const tHiringType = useTranslations("jobHiringType");
  const tBookmark = useTranslations("bookmark");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const [isBookmarked, setIsBookmarked] = useState(initialIsBookmarked);
  const [isBookmarkLoading, setIsBookmarkLoading] = useState(false);
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);
  const [isKYCDialogOpen, setIsKYCDialogOpen] = useState(false);
  const [isClientProfileOpen, setIsClientProfileOpen] = useState(false);
  const [isProposalDialogOpen, setIsProposalDialogOpen] = useState(false);
  const [clientName, setClientName] = useState<string | null>(null);
  const [clientAvatar, setClientAvatar] = useState<string | null>(null);
  const [clientData, setClientData] = useState<{
    name: string;
    avatarUrl: string | null;
    createdAt: string | Date | null;
    companyName: string | null;
  } | null>(null);
  const [clientLoading, setClientLoading] = useState(true);

  const { can } = useActionPermission();
  const canAddBookmark = can("POST", "/api/manage-jobs/jobs/:slug/bookmark");
  const canRemoveBookmark = can("DELETE", "/api/manage-jobs/bookmarks/:slug");
  const canViewMyProposal =
    role === "FREELANCER" &&
    (can("GET", "/api/proposals/jobs/:jobId/mine") ||
      can("GET", "/api/proposals/my"));
  const canCreateProposal = can("POST", "/api/proposals/jobs/:jobId");
  const canSaveDraft = can("POST", "/api/proposals/jobs/:jobId/drafts");
  const canViewDetail = can("GET", "/api/proposals/:id");

  const isOwnJob = currentUserId != null && job.clientId === currentUserId;
  const isClientRole = role === "CLIENT" || isOwnJob;
  const canBookmark =
    role === "FREELANCER" && !isOwnJob && (canAddBookmark || canRemoveBookmark);

  useEffect(() => {
    setIsBookmarked(initialIsBookmarked);
  }, [initialIsBookmarked]);

  useEffect(() => {
    const handleBookmarkUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        slug: string;
        isBookmarked: boolean;
      }>;
      if (!customEvent.detail) return;
      if (customEvent.detail.slug === job.slug) {
        setIsBookmarked(customEvent.detail.isBookmarked);
      }
    };

    window.addEventListener("frevia:bookmark-updated", handleBookmarkUpdated);
    return () => {
      window.removeEventListener(
        "frevia:bookmark-updated",
        handleBookmarkUpdated,
      );
    };
  }, [job.slug]);

  const activeProposalQuery = useQuery({
    queryKey: ["proposals", "job", job.id, "mine"],
    queryFn: () => proposalApiRequest.getMyProposalForJob(job.id),
    enabled: canViewMyProposal,
    initialData: existingProposal ?? undefined,
    retry: false,
  });

  const formatBudget = (
    target: Pick<ViewJobDetailResType, "budgetMin" | "budgetMax">,
  ) => {
    if (target.budgetMin === null || target.budgetMax === null) {
      return t("negotiable");
    }

    return `$${format.number(target.budgetMin)} - $${format.number(target.budgetMax)}`;
  };

  const formatDate = (value: string | Date | null) => {
    if (!value) return t("notSet");

    return format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatPostedTime = (value: string | Date) => {
    const hours = Math.max(
      0,
      Math.floor((Date.now() - new Date(value).getTime()) / (60 * 60 * 1000)),
    );

    if (hours < 1) return tCommon("justNow");
    if (hours < 24) return tCommon("hoursAgo", { hours });

    return tCommon("daysAgo", { days: Math.floor(hours / 24) });
  };

  const activeProposal = activeProposalQuery.data ?? existingProposal;
  const isPositionsFilled = job.positionsFilled >= job.positionsRequired;
  const isExpired = isPast(job.expiryDate);
  const isDeadlinePassed = isPast(job.deadline);
  const canReceiveProposals =
    job.status === "OPEN" &&
    !isExpired &&
    !isDeadlinePassed &&
    !isPositionsFilled;

  const proposalPresentation = activeProposal
    ? {
      badgeClassName: proposalStatusStyles[activeProposal.status] || "bg-muted text-muted-foreground",
      message: t(`proposal.${activeProposal.status}.message`),
    }
    : null;

  const deadlineUrgencyKind = getDeadlineUrgencyKind(job.deadline);
  const deadlineUrgencyLabel =
    deadlineUrgencyKind === "passed"
      ? t("deadlinePassed")
      : deadlineUrgencyKind === "soon"
        ? t("dueSoon")
        : null;

  const clientInitial = (clientName ?? "C").slice(0, 1).toUpperCase();

  useEffect(() => {
    let active = true;

    void (async () => {
      setClientLoading(true);
      try {
        const response = await accountProfileApi.getClientProfile(job.clientId);
        if (!active) return;
        const name =
          response.data.clientProfile.companyName ??
          response.data.displayName ??
          t("clientFallback", { id: job.clientId });
        setClientName(name);
        setClientAvatar(response.data.avatarUrl ?? null);
        setClientData({
          name,
          avatarUrl: response.data.avatarUrl ?? null,
          createdAt: response.data.createdAt ?? null,
          companyName: response.data.clientProfile.companyName ?? null,
        });
      } catch {
        if (!active) return;
        setClientName(t("clientFallback", { id: job.clientId }));
        setClientAvatar(null);
      } finally {
        if (active) setClientLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [job.clientId, t]);

  const requireFreelancer = (action: () => void) => {
    if (role === "GUEST") {
      const currentPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : "";
      const loginUrl = currentPath
        ? `/login?redirect=${encodeURIComponent(currentPath)}`
        : "/login";
      router.push(loginUrl);
      return;
    }
    if (role !== "FREELANCER") {
      toastError({ message: t("switchToFreelancer") });
      return;
    }
    action();
  };

  const toggleBookmark = () => {
    requireFreelancer(() => {
      if (isBookmarked) {
        setIsRemoveDialogOpen(true);
        return;
      }

      if (!canAddBookmark) {
        toastError({ message: tBookmark("noPermission") });
        return;
      }

      void (async () => {
        setIsBookmarkLoading(true);
        try {
          await jobApiRequest.bookmarkJob(job.slug);
          setIsBookmarked(true);
          toastSuccess({ message: tBookmark("added") });
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("frevia:bookmark-updated", {
                detail: { slug: job.slug, isBookmarked: true },
              }),
            );
          }
        } catch (error) {
          toastError({
            message: getBookmarkErrorMessage(error, tBookmark, false),
          });
        } finally {
          setIsBookmarkLoading(false);
        }
      })();
    });
  };

  const removeBookmark = async () => {
    if (!canRemoveBookmark) {
      toastError({ message: tBookmark("noPermission") });
      return;
    }
    setIsBookmarkLoading(true);
    try {
      await jobApiRequest.removeBookmark(job.slug);
      setIsBookmarked(false);
      setIsRemoveDialogOpen(false);
      toastSuccess({ message: tBookmark("removed") });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("frevia:bookmark-updated", {
            detail: { slug: job.slug, isBookmarked: false },
          }),
        );
      }
    } catch (error) {
      toastError({
        message: getBookmarkErrorMessage(error, tBookmark, true),
      });
    } finally {
      setIsBookmarkLoading(false);
    }
  };

  const ensureIdentityVerified = async () => {
    try {
      const status = await accountProfileApi.getIdentityStatus();
      if (status.data?.status !== VerificationStatus.APPROVED) {
        setIsKYCDialogOpen(true);
        return false;
      }
      return true;
    } catch {
      return true;
    }
  };

  const openProposalAction = () => {
    requireFreelancer(async () => {
      const verified = await ensureIdentityVerified();
      if (!verified) return;

      if (activeProposal) {
        if (!canViewDetail) {
          toastError({ message: tBookmark("viewListAccessDenied") });
          return;
        }
        router.push(`/freelancer/proposals/${activeProposal.id}`);
        return;
      }

      if (!canReceiveProposals) {
        toastError({ message: t("notAccepting") });
        return;
      }

      if (!canCreateProposal && !canSaveDraft) {
        toastError({ message: t("cannotApplyOwnJob") });
        return;
      }

      void activeProposalQuery
        .refetch()
        .then(({ data }) => {
          if (data) {
            router.push(`/freelancer/proposals/${data.id}`);
            return;
          }
          setIsProposalDialogOpen(true);
        })
        .catch(() => {
          setIsProposalDialogOpen(true);
        });
    });
  };

  const realProposalsCount = job.proposalsCount ?? (activeProposal ? 1 : 0);

  const proposalActionLabel = activeProposal
    ? canViewDetail
      ? activeProposal.status === "DRAFT" && canReceiveProposals
        ? t("continueProposal")
        : t("viewProposal")
      : null
    : canReceiveProposals && (role !== "FREELANCER" || canCreateProposal || canSaveDraft)
      ? t("applyNow")
      : null;

  const jobSpecs = [
    {
      key: "budgetType",
      icon: Clock,
      label: t("summary.budgetType"),
      value: tBudgetType(job.budgetType),
    },
    {
      key: "deadline",
      icon: CalendarDays,
      label: t("summary.deadline"),
      value: formatDate(job.deadline),
    },
    {
      key: "hiringCapacity",
      icon: ShieldCheck,
      label: t("hiringCapacity"),
      value:
        job.hiringType === "MULTIPLE"
          ? t("positionsBadge", {
              filled: job.positionsFilled,
              required: job.positionsRequired,
            })
          : tHiringType("SINGLE"),
    },
    ...(job.expiryDate
      ? [
          {
            key: "expires",
            icon: CalendarDays,
            label: t("summary.expires"),
            value: formatDate(job.expiryDate),
          },
        ]
      : []),
    {
      key: "status",
      icon: Briefcase,
      label: t("summary.status"),
      value: tStatus(job.status),
    },
    {
      key: "proposals",
      icon: Users,
      label: t("activityOnThisJob"),
      value: String(realProposalsCount),
    },
  ];

  const renderPrimaryActions = (compact = false) => {
    if (isClientRole) {
      return (
        <Button
          asChild
          size={compact ? "sm" : "default"}
          className={
            compact
              ? "bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 cursor-pointer"
              : "w-full h-10 rounded-xl bg-black px-5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 cursor-pointer shadow-xs"
          }
        >
          <Link href={`/client/jobs/${job.id}/proposals`}>
            <Users className="mr-2 size-4" />
            {t("checkProposalsBtn")} ({realProposalsCount})
          </Link>
        </Button>
      );
    }

    return (
      <>
        {proposalActionLabel ? (
          <Button
            size={compact ? "sm" : "default"}
            className={
              compact
                ? `${!embedded ? "rounded-none px-4" : ""} bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 font-semibold cursor-pointer`
                : `w-full ${!embedded ? "h-11 rounded-none" : "h-10 rounded-xl"} bg-[#0069D3] px-5 text-xs font-semibold text-white hover:bg-[#005bb8] cursor-pointer shadow-xs`
            }
            disabled={canBookmark && activeProposalQuery.isFetching}
            onClick={openProposalAction}
          >
            {canBookmark && activeProposalQuery.isFetching
              ? t("checkingProposal")
              : proposalActionLabel}
          </Button>
        ) : null}

        {canBookmark || role === "GUEST" ? (
          <Button
            size={compact ? "icon" : "default"}
            variant="outline"
            className={
              compact
                ? `${!embedded ? "size-10 rounded-none border-[var(--lp-ring)]" : "size-9 border-zinc-300 dark:border-zinc-700"} cursor-pointer`
                : `w-full ${!embedded ? "h-11 rounded-none border-[var(--lp-ring)] px-5 gap-2" : "h-10 rounded-xl border-zinc-300 px-4 dark:border-zinc-700"} text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer`
            }
            onClick={toggleBookmark}
            disabled={isBookmarkLoading}
            aria-label={compact ? (isBookmarked ? tBookmark("remove") : tBookmark("save")) : undefined}
          >
            {isBookmarkLoading ? (
              <Loader2 className={compact ? "size-4 animate-spin" : "mr-1.5 size-4 animate-spin"} />
            ) : (
              <Bookmark
                className={`${compact ? "size-4" : "mr-1.5 size-4"} ${
                  isBookmarked ? "fill-foreground text-foreground" : ""
                }`}
              />
            )}
            {compact ? null : isBookmarked ? tBookmark("remove") : tBookmark("save")}
          </Button>
        ) : null}
      </>
    );
  };

  const isEditorial = !embedded;

  return (
    <div
      className={
        isEditorial
          ? "frevia-landing flex min-h-screen flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]"
          : "flex min-h-screen flex-col bg-background font-sans"
      }
    >
      {!embedded ? <Header role={role} variant="landing" /> : null}

      <main className="flex-1 pb-24 lg:pb-16">
        <div
          className={
            isEditorial
              ? "mx-auto max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-[var(--lp-gutter)]"
              : "mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8"
          }
        >
          {/* Top Breadcrumb & Back Link */}
          <div
            className={
              isEditorial
                ? "mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lp-ring)] pb-4 text-xs sm:text-sm text-[var(--lp-fg-muted)]"
                : "mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4 text-xs sm:text-sm text-muted-foreground"
            }
          >
            <nav className="flex min-w-0 items-center gap-2">
              <Link href="/" className="hover:text-[#0069D3] transition-colors">
                {tCommon("home")}
              </Link>
              <span className="text-muted-foreground/40">/</span>
              <Link href={basePath} className="hover:text-[#0069D3] transition-colors">
                {isClientRole ? tCommon("jobs") || "Jobs" : t("findWork")}
              </Link>
              <span className="text-muted-foreground/40">/</span>
              <span className="truncate font-medium text-foreground">
                {job.title}
              </span>
            </nav>

            <Link
              href={basePath}
              className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[#0069D3] hover:text-[#005bb8] transition-colors"
            >
              <ArrowLeft className="size-4" />
              {t("backToJobs")}
            </Link>
          </div>

          {/* 2-Column Editorial Layout: Main Content (left) + Sticky Action & Specs Sidebar (right) */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            {/* ── Left Column: Header, Notices, Description, Skills, Related Jobs ── */}
            <div className="min-w-0 space-y-8">
              {/* 1. Header: Status/Urgency Badges, Title & Quick Meta */}
              <header className="space-y-3">
                {(deadlineUrgencyLabel || job.status !== "OPEN" || (job.jobCategories?.length ?? 0) > 0) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {job.status !== "OPEN" && (
                      <Badge variant="secondary" className="text-xs font-semibold">
                        {tStatus(job.status)}
                      </Badge>
                    )}
                    {deadlineUrgencyLabel && (
                      <Badge
                        variant="outline"
                        className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      >
                        {deadlineUrgencyLabel}
                      </Badge>
                    )}
                    {job.jobCategories?.map((cat) => (
                      <span
                        key={cat.id}
                        className={
                          isEditorial
                            ? "v-chip"
                            : "inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-0.5 text-xs font-medium text-muted-foreground"
                        }
                      >
                        <Tag className="size-3" />
                        {cat.name}
                      </span>
                    ))}
                  </div>
                )}

                <h1
                  className={
                    isEditorial
                      ? "display-head text-2xl sm:text-4xl lg:text-5xl leading-tight"
                      : "text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground leading-tight"
                  }
                >
                  {job.title}
                </h1>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-muted-foreground">
                  <span>{t("postedAt", { time: formatPostedTime(job.createdAt) })}</span>
                  <span className="text-border">•</span>
                  <span>
                    {t("proposalsActivity")} <strong className="font-semibold text-foreground">{realProposalsCount}</strong>
                  </span>
                </div>

                {/* Proposal status card if applied */}
                {activeProposal && proposalPresentation && (
                  <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={proposalPresentation.badgeClassName}
                      >
                        {tProposalStatus(activeProposal.status)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {proposalPresentation.message}
                    </p>
                  </div>
                )}

                {/* Closed job alert if any */}
                {!canReceiveProposals && !activeProposal ? (
                  <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs font-medium text-muted-foreground dark:border-zinc-800 dark:bg-zinc-900">
                    {isPositionsFilled
                      ? t("positionsFilledClosed", {
                          filled: job.positionsFilled,
                          required: job.positionsRequired,
                        })
                      : isExpired
                        ? t("expiredClosed")
                        : isDeadlinePassed
                          ? t("deadlinePassedClosed")
                          : t("notAccepting")}
                  </div>
                ) : null}
              </header>

              {/* 2. Description / Scope Section */}
              <section className="border-t border-border/60 pt-6">
                <h2 className="text-base sm:text-lg font-bold text-foreground mb-3">
                  {t("summaryHeading")}
                </h2>
                <JobDescription description={job.description} />
              </section>

              {/* 3. Skills and Expertise */}
              <section className="border-t border-border/60 pt-6">
                <h2 className="text-base sm:text-lg font-bold text-foreground mb-3">
                  {t("skillsAndExpertise")}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {job.skills.length > 0 ? (
                    job.skills.map((skill) => (
                      <span
                        key={skill.skillId}
                        className={
                          isEditorial
                            ? "rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5 font-mono text-xs uppercase tracking-[0.04em] text-[var(--lp-fg-sub)]"
                            : "rounded-full bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 transition-colors"
                        }
                      >
                        {skill.skill.name}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t("noSkills")}
                    </p>
                  )}
                </div>
              </section>

              {/* 4. Similar Projects */}
              {relatedJobs.length > 0 && (
                <section
                  className={
                    isEditorial
                      ? "border-t border-[var(--lp-ring)] pt-6"
                      : "border-t border-border/60 pt-6"
                  }
                >
                  <div className="flex items-center justify-between pb-3">
                    <h2 className="text-base sm:text-lg font-bold text-foreground">
                      {t("similarProjects")}
                    </h2>
                    {relatedSkill && (
                      <Link
                        href={`${basePath}?keyword=${encodeURIComponent(relatedSkill)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0069D3] hover:underline"
                      >
                        {t("viewMore")}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                  <ul
                    className={
                      isEditorial
                        ? "divide-y divide-[var(--lp-ring)] border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]"
                        : "divide-y divide-border rounded-xl border border-border bg-card"
                    }
                  >
                    {relatedJobs.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={
                            role === "FREELANCER"
                              ? `/freelancer/jobs/${item.slug}`
                              : `/job/${item.slug}`
                          }
                          className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-3.5 transition-colors hover:bg-muted/40"
                        >
                          <span className="text-sm font-medium text-foreground group-hover:text-[#0069D3] transition-colors">
                            {item.title}
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0">
                            {formatBudget(item)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* ── Right Column: Sticky Budget, Primary Actions, Key Specs & Client Card ── */}
            <aside className="space-y-5 lg:sticky lg:top-20">
              {/* Primary Action & Job Specifications Card */}
              <div
                className={
                  isEditorial
                    ? "space-y-5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6"
                    : "rounded-2xl border border-border bg-card p-5 space-y-5"
                }
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <DollarSign className="size-3.5" />
                      {t("summary.budget")}
                    </span>
                    <Badge variant="outline" className="text-[11px] font-medium">
                      {tBudgetType(job.budgetType)}
                    </Badge>
                  </div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatBudget(job)}
                  </p>
                </div>

                <div className="hidden lg:flex flex-col gap-2.5">
                  {renderPrimaryActions(false)}
                </div>

                <dl className="divide-y divide-border/60 border-t border-border/60 pt-1">
                  {jobSpecs.map(({ key, icon: Icon, label, value }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <dt className="flex items-center gap-2 text-muted-foreground">
                        <Icon className="size-3.5 shrink-0" />
                        <span>{label}</span>
                      </dt>
                      <dd className="font-semibold text-right text-foreground">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* About the Client Card */}
              <div
                className={
                  isEditorial
                    ? "space-y-4 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6"
                    : "rounded-2xl border border-border bg-card p-5 space-y-4"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-foreground">
                    {t("aboutTheClient")}
                  </h2>
                  <span className="text-[11px] text-muted-foreground">
                    {t("memberSince", {
                      date: clientData?.createdAt
                        ? formatDate(clientData.createdAt)
                        : "2024",
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {clientAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={clientAvatar}
                      alt={clientName ?? t("client")}
                      onError={() => setClientAvatar(null)}
                      className="size-11 rounded-full object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                      {clientLoading ? "…" : clientInitial}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground text-sm">
                      {clientLoading ? t("loading") : clientName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("clientOnFrevia")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className={
                      isEditorial
                        ? "h-10 w-full rounded-none border-[var(--lp-ring)] px-4 text-xs font-semibold cursor-pointer"
                        : "w-full rounded-xl text-xs font-semibold border-zinc-300 dark:border-zinc-700 cursor-pointer"
                    }
                    onClick={() => setIsClientProfileOpen(true)}
                  >
                    {t("viewClientProfile")}
                  </Button>

                  {!isClientRole && (
                    <Button
                      variant="outline"
                      size="sm"
                      className={
                        isEditorial
                          ? "h-10 w-full gap-2 rounded-none border-[var(--lp-ring)] px-4 text-xs font-semibold cursor-pointer"
                          : "w-full rounded-xl text-xs font-semibold border-zinc-300 dark:border-zinc-700 cursor-pointer"
                      }
                      onClick={() => {
                        requireFreelancer(() => {
                          router.push(
                            `/conversations/new?participantId=${job.clientId}`,
                          );
                        });
                      }}
                    >
                      <MessageSquare className="size-3.5 shrink-0" />
                      {t("connectWithClient")}
                    </Button>
                  )}
                </div>
              </div>

              {/* Escrow Protection Trust Notice */}
              <div
                className={
                  isEditorial
                    ? "flex items-start gap-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-5"
                    : "rounded-2xl border border-border/80 bg-muted/30 p-4 flex items-start gap-3"
                }
              >
                <ShieldCheck className="size-4 text-[#0069D3] dark:text-[#388efa] mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">
                    {t("escrowProtectionTitle")}
                  </p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {t("escrowProtectionDesc")}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* Floating Action Bar on Mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground">{t("summary.budget")}</p>
            <p className="text-sm font-bold tabular-nums text-foreground">{formatBudget(job)}</p>
          </div>
          <div className="flex items-center gap-2">
            {renderPrimaryActions(true)}
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <AlertDialog open={isRemoveDialogOpen} onOpenChange={setIsRemoveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("removeDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("removeDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("removeDialog.cancel")}</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={isBookmarkLoading}
              onClick={removeBookmark}
            >
              {isBookmarkLoading
                ? t("removeDialog.removing")
                : t("removeDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isKYCDialogOpen} onOpenChange={setIsKYCDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("kycDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("kycDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("kycDialog.cancel")}</AlertDialogCancel>
            <Button
              className="bg-[#0069D3] text-white hover:bg-[#005bb8]"
              onClick={() => {
                setIsKYCDialogOpen(false);
                router.push("/freelancer/profile?tab=identity");
              }}
            >
              {t("kycDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ClientProfileSheet
        userId={job.clientId}
        open={isClientProfileOpen}
        onOpenChange={setIsClientProfileOpen}
      />

      <ProposalDialog
        jobId={job.id}
        jobTitle={job.title}
        budgetMin={job.budgetMin !== null ? Number(job.budgetMin) : null}
        budgetMax={job.budgetMax !== null ? Number(job.budgetMax) : null}
        deadline={job.deadline}
        open={isProposalDialogOpen}
        onOpenChange={setIsProposalDialogOpen}
      />

      {!embedded ? <Footer variant="landing" /> : null}
    </div>
  );
}
