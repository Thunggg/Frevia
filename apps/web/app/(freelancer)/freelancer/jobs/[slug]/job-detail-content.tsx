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
              ? "btn-primary-themed cursor-pointer rounded-none px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
              : "btn-primary-themed h-10 w-full cursor-pointer rounded-none px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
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
                ? "btn-primary-themed cursor-pointer rounded-none px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
                : "btn-primary-themed h-11 w-full cursor-pointer rounded-none px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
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
                ? "size-10 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-fg)]"
                : "h-11 w-full cursor-pointer gap-2 rounded-none border-[var(--lp-ring)] bg-transparent px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-fg)]"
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
                  isBookmarked ? "fill-current text-[var(--lp-accent)]" : ""
                }`}
              />
            )}
            {compact ? null : isBookmarked ? tBookmark("remove") : tBookmark("save")}
          </Button>
        ) : null}
      </>
    );
  };

  return (
    <div className="frevia-landing flex min-h-screen flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      {!embedded ? <Header role={role} variant="landing" /> : null}

      <main className="flex-1 pb-24 lg:pb-16">
        <div
          className={
            !embedded
              ? "mx-auto max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-[var(--lp-gutter)]"
              : "mx-auto max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-10"
          }
        >
          {/* Top Breadcrumb & Back Link */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lp-ring)] pb-4 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
            <nav className="flex min-w-0 items-center gap-2">
              <Link href="/" className="transition-colors hover:text-[var(--lp-accent)]">
                {tCommon("home")}
              </Link>
              <span className="text-[var(--lp-fg-muted)]/50">/</span>
              <Link href={basePath} className="transition-colors hover:text-[var(--lp-accent)]">
                {isClientRole ? tCommon("jobs") || "Jobs" : t("findWork")}
              </Link>
              <span className="text-[var(--lp-fg-muted)]/50">/</span>
              <span className="truncate font-semibold text-[var(--lp-fg)]">
                {job.title}
              </span>
            </nav>

            <Link
              href={basePath}
              className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[var(--lp-accent)] transition-colors hover:underline"
            >
              <ArrowLeft className="size-3.5" />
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
                      <Badge
                        variant="secondary"
                        className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)]"
                      >
                        {tStatus(job.status)}
                      </Badge>
                    )}
                    {deadlineUrgencyLabel && (
                      <Badge
                        variant="outline"
                        className="rounded-none border-amber-500/40 bg-amber-500/10 font-mono text-[11px] uppercase tracking-[0.05em] text-amber-700 dark:text-amber-300"
                      >
                        {deadlineUrgencyLabel}
                      </Badge>
                    )}
                    {job.jobCategories?.map((cat) => (
                      <span
                        key={cat.id}
                        className="v-chip"
                      >
                        <Tag className="size-3" />
                        {cat.name}
                      </span>
                    ))}
                  </div>
                )}

                <h1 className="display-head text-2xl leading-tight sm:text-4xl lg:text-5xl">
                  {job.title}
                </h1>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-xs text-[var(--lp-fg-muted)]">
                  <span>{t("postedAt", { time: formatPostedTime(job.createdAt) })}</span>
                  <span className="text-[var(--lp-ring)]">•</span>
                  <span>
                    {t("proposalsActivity")} <strong className="font-semibold tabular-nums text-[var(--lp-fg)]">{realProposalsCount}</strong>
                  </span>
                </div>

                {/* Proposal status card if applied */}
                {activeProposal && proposalPresentation && (
                  <div className="mt-3 space-y-1.5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-4">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={`rounded-none font-mono text-[11px] uppercase tracking-[0.05em] ${proposalPresentation.badgeClassName}`}
                      >
                        {tProposalStatus(activeProposal.status)}
                      </Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--lp-fg-sub)]">
                      {proposalPresentation.message}
                    </p>
                  </div>
                )}

                {/* Closed job alert if any */}
                {!canReceiveProposals && !activeProposal ? (
                  <div className="mt-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-3.5 text-xs font-medium text-[var(--lp-fg-sub)]">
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
              <section className="border-t border-[var(--lp-ring)] pt-6">
                <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg)]">
                  {t("summaryHeading")}
                </h2>
                <JobDescription description={job.description} />
              </section>

              {/* 3. Skills and Expertise */}
              <section className="border-t border-[var(--lp-ring)] pt-6">
                <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg)]">
                  {t("skillsAndExpertise")}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {job.skills.length > 0 ? (
                    job.skills.map((skill) => (
                      <span
                        key={skill.skillId}
                        className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5 font-mono text-xs uppercase tracking-[0.04em] text-[var(--lp-fg-sub)]"
                      >
                        {skill.skill.name}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--lp-fg-muted)]">
                      {t("noSkills")}
                    </p>
                  )}
                </div>
              </section>

              {/* 4. Similar Projects */}
              {relatedJobs.length > 0 && (
                <section className="border-t border-[var(--lp-ring)] pt-6">
                  <div className="flex items-center justify-between pb-3">
                    <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg)]">
                      {t("similarProjects")}
                    </h2>
                    {relatedSkill && (
                      <Link
                        href={`${basePath}?keyword=${encodeURIComponent(relatedSkill)}`}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-accent)] hover:underline"
                      >
                        {t("viewMore")}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                  <ul className="divide-y divide-[var(--lp-ring)] rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
                    {relatedJobs.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={
                            role === "FREELANCER"
                              ? `/freelancer/jobs/${item.slug}`
                              : `/job/${item.slug}`
                          }
                          className="group flex flex-col gap-1 px-4 py-3.5 transition-colors hover:bg-[var(--lp-surface)] sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span className="text-sm font-medium text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)]">
                            {item.title}
                          </span>
                          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--lp-fg-muted)]">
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
              <div className="space-y-5 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                      <DollarSign className="size-3.5" />
                      {t("summary.budget")}
                    </span>
                    <Badge
                      variant="outline"
                      className="rounded-none border-[var(--lp-ring)] font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-sub)]"
                    >
                      {tBudgetType(job.budgetType)}
                    </Badge>
                  </div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-[var(--lp-fg)]">
                    {formatBudget(job)}
                  </p>
                </div>

                <div className="hidden flex-col gap-2.5 lg:flex">
                  {renderPrimaryActions(false)}
                </div>

                <dl className="divide-y divide-[var(--lp-ring)] border-t border-[var(--lp-ring)] pt-1">
                  {jobSpecs.map(({ key, icon: Icon, label, value }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <dt className="flex items-center gap-2 text-[var(--lp-fg-muted)]">
                        <Icon className="size-3.5 shrink-0" />
                        <span>{label}</span>
                      </dt>
                      <dd className="text-right font-mono font-semibold tabular-nums text-[var(--lp-fg)]">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* About the Client Card */}
              <div className="space-y-4 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg)]">
                    {t("aboutTheClient")}
                  </h2>
                  <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--lp-fg-muted)]">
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
                      className="size-11 shrink-0 rounded-none border border-[var(--lp-ring)] object-cover"
                    />
                  ) : (
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono text-sm font-semibold text-[var(--lp-fg)]">
                      {clientLoading ? "…" : clientInitial}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--lp-fg)]">
                      {clientLoading ? t("loading") : clientName}
                    </p>
                    <p className="text-xs text-[var(--lp-fg-muted)]">
                      {t("clientOnFrevia")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 w-full cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-fg)]"
                    onClick={() => setIsClientProfileOpen(true)}
                  >
                    {t("viewClientProfile")}
                  </Button>

                  {!isClientRole && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-10 w-full cursor-pointer gap-2 rounded-none border-[var(--lp-ring)] bg-transparent px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-fg)]"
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
              <div className="flex items-start gap-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--lp-accent)]" />
                <div className="space-y-1">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--lp-fg)]">
                    {t("escrowProtectionTitle")}
                  </p>
                  <p className="text-[11px] leading-relaxed text-[var(--lp-fg-sub)]">
                    {t("escrowProtectionDesc")}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* Floating Action Bar on Mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--lp-ring)] bg-[var(--lp-bg)]/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">{t("summary.budget")}</p>
            <p className="font-mono text-sm font-bold tabular-nums text-[var(--lp-fg)]">{formatBudget(job)}</p>
          </div>
          <div className="flex items-center gap-2">
            {renderPrimaryActions(true)}
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <AlertDialog open={isRemoveDialogOpen} onOpenChange={setIsRemoveDialogOpen}>
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#090a0c] dark:text-[#f0f2f5]">{t("removeDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription className="text-[#4b5563] dark:text-[#9a9fa5]">
              {t("removeDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12">
              {t("removeDialog.cancel")}
            </AlertDialogCancel>
            <Button
              variant="destructive"
              className="rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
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
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#090a0c] dark:text-[#f0f2f5]">{t("kycDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription className="text-[#4b5563] dark:text-[#9a9fa5]">
              {t("kycDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12">
              {t("kycDialog.cancel")}
            </AlertDialogCancel>
            <Button
              className="rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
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
