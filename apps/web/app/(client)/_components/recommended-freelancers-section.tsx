"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  Eye,
  Loader2,
  MessageSquare,
  RefreshCw,
  UserRound,
} from "@/components/icons";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import type {
  RecommendationComponentsType,
  RecommendedFreelancerType,
} from "@shared/types";
import recommendationApiRequest from "@/apiRequests/recommendation";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useCreateConversation } from "@/hooks/use-conversation";
import { RecommendationExplanationDialog } from "@/app/(freelancer)/_components/recommendation-explanation-dialog";
import { MatchingProgressBar } from "@/components/matching-progress-bar";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { FreelancerProfileSheet } from "./freelancer-profile-sheet";

type RecommendedFreelancersSectionProps = {
  jobId: number;
  jobTitle: string;
  jobStatus?: string;
  limit?: number;
};

type ExplanationModalState = {
  open: boolean;
  recommendationId: number | null;
  candidateName: string;
  components?: RecommendationComponentsType;
  matchScore?: number;
};

const MAX_VISIBLE_SKILLS = 5;

function formatRelativeUpdatedAt(
  iso: string | null | undefined,
  t: ReturnType<typeof useTranslations<"recommendation">>,
): string {
  if (!iso) return "";
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return t("updatedJustNow");
  if (mins < 60) return t("updatedMinutesAgo", { count: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t("updatedHoursAgo", { count: hours });
  return t("updatedDaysAgo", { count: Math.floor(hours / 24) });
}

function RecommendedFreelancersSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#121416]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-none" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32 rounded-none" />
                <Skeleton className="h-3 w-24 rounded-none" />
              </div>
            </div>
            <Skeleton className="h-6 w-24 rounded-none" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Skeleton className="h-5 w-16 rounded-none" />
            <Skeleton className="h-5 w-20 rounded-none" />
            <Skeleton className="h-5 w-14 rounded-none" />
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Skeleton className="h-8 w-24 rounded-none" />
            <Skeleton className="h-8 w-24 rounded-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Khối hiển thị danh sách ứng viên phù hợp do AI gợi ý cho một Job của Client.
 */
export function RecommendedFreelancersSection({
  jobId,
  jobTitle,
  jobStatus,
  limit = 10,
}: RecommendedFreelancersSectionProps) {
  const router = useRouter();
  const t = useTranslations("recommendation");
  const { can } = useActionPermission();

  const canViewRecommendedFreelancers = can(
    "GET",
    "/api/recommendations/freelancers",
  );
  const canViewExplanation = can(
    "GET",
    "/api/recommendations/:id/explanation",
  );
  const canCreateConversation = can("POST", "/api/conversations");

  const createConversation = useCreateConversation();
  const [messagingUserId, setMessagingUserId] = useState<number | null>(null);

  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] =
    useState<RecommendedFreelancerType | null>(null);

  const [explanationModal, setExplanationModal] =
    useState<ExplanationModalState>({
      open: false,
      recommendationId: null,
      candidateName: "",
    });
  const [refreshJobId, setRefreshJobId] = useState<string | null>(null);
  const [isRefreshingCandidates, setIsRefreshingCandidates] = useState(false);
  const [refreshPercent, setRefreshPercent] = useState<number | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshCompletedToken, setRefreshCompletedToken] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);
  const [dismissingId, setDismissingId] = useState<number | null>(null);
  const [freshCandidates, setFreshCandidates] = useState<
    RecommendedFreelancerType[] | null
  >(null);

  const isClosedFinal =
    jobStatus === "CANCELLED" || jobStatus === "COMPLETED";

  const recommendedQuery = useQuery({
    queryKey: ["recommended-freelancers", jobId, limit],
    enabled: canViewRecommendedFreelancers && !isClosedFinal,
    queryFn: async () => {
      const res = await recommendationApiRequest.getRecommendedFreelancers(
        jobId,
        limit,
        false,
      );
      if (res.data?.updatedAt) {
        setUpdatedAt(res.data.updatedAt);
      }
      setFreshCandidates(null);
      return res.data?.data ?? [];
    },
  });

  if (!canViewRecommendedFreelancers || isClosedFinal) {
    return null;
  }

  const candidates = (freshCandidates ?? recommendedQuery.data ?? []).filter(
    (c) => !dismissedIds.includes(c.profileId),
  );

  const refetchCandidatesKeepOld = async () => {
    setIsRefreshingCandidates(true);
    try {
      const res = await recommendationApiRequest.getRecommendedFreelancers(
        jobId,
        limit,
        true,
      );
      const isFallback = Boolean(res.data?.notice || res.data?.fromCache);
      const nextItems = res.data?.data ?? [];
      if (!isFallback || nextItems.length > 0) {
        setFreshCandidates(nextItems);
      }
      if (res.data?.updatedAt !== undefined) {
        setUpdatedAt(res.data.updatedAt ?? null);
      }
      if (isFallback) {
        const msg =
          res.data?.notice === "AI_FEATURE_DISABLED"
            ? t("refreshMaintenance")
            : t("refreshUnavailable");
        setRefreshError(msg);
        toastError({ message: msg });
      } else {
        setRefreshError(null);
        setRefreshCompletedToken((n) => n + 1);
        toastSuccess({ message: t("refreshCandidatesSuccess") });
      }
    } catch {
      const msg = t("refreshCandidatesFailed");
      setRefreshError(msg);
      toastError({ message: msg });
    } finally {
      setIsRefreshingCandidates(false);
    }
  };

  const handleRefreshCandidates = async () => {
    if (isRefreshingCandidates || refreshJobId) return;
    setRefreshError(null);
    setIsRefreshingCandidates(true);
    try {
      const res = await recommendationApiRequest.refreshFreelancers(jobId);
      setRefreshJobId(res.data.jobId);
      setIsRefreshingCandidates(false);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 429) {
        setIsRefreshingCandidates(false);
        toastError({ message: t("refreshCooldown") });
        return;
      }
      if (status !== 403 && status !== 404) {
        const code = (err as { code?: string; response?: { code?: string } })?.code ??
          (err as { response?: { code?: string } })?.response?.code;
        const msg =
          code === "AI_FEATURE_DISABLED"
            ? t("refreshMaintenance")
            : t("refreshUnavailable");
        setRefreshError(msg);
        setIsRefreshingCandidates(false);
        toastError({ message: msg });
        return;
      }
      await refetchCandidatesKeepOld();
    }
  };

  const handleDismissCandidate = async (profileId: number) => {
    setDismissingId(profileId);
    try {
      await recommendationApiRequest.dismiss("cv", profileId, "not_relevant");
      setDismissedIds((prev) => [...prev, profileId]);
      toastSuccess({ message: t("dismissCandidateSuccess") });
    } catch {
      toastError({ message: t("dismissCandidateFailed") });
    } finally {
      setDismissingId(null);
    }
  };

  const handleOpenExplanation = (candidate: RecommendedFreelancerType) => {
    setExplanationModal({
      open: true,
      recommendationId: candidate.recommendationId,
      candidateName:
        candidate.displayName || candidate.title || jobTitle,
      components: candidate.components,
      matchScore: candidate.score,
    });
  };

  const handleOpenProfile = (candidate: RecommendedFreelancerType) => {
    setSelectedCandidate(candidate);
    setProfileSheetOpen(true);
  };

  const handleMessageCandidate = async (candidate: RecommendedFreelancerType) => {
    if (!canCreateConversation || messagingUserId !== null) return;
    setMessagingUserId(candidate.userId);
    try {
      const conv = await createConversation.mutateAsync(candidate.userId);
      router.push(`/client/conversations/${conv.slug ?? conv.id}`);
    } catch {
      router.push(`/client/conversations?userId=${candidate.userId}`);
    } finally {
      setMessagingUserId(null);
    }
  };

  return (
    <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 font-sans dark:border-white/10 dark:bg-[#121416]">
      {/* Header */}
      <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[#090a0c]/12 pb-3 dark:border-white/10 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5] sm:text-base">
              {t("recommendedFreelancersTitle")}
            </h2>
            {!recommendedQuery.isLoading && candidates.length > 0 && (
              <span className="inline-flex items-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {candidates.length}
              </span>
            )}
          </div>
          <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("recommendedFreelancersDesc")}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {updatedAt && (
            <span className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
              {formatRelativeUpdatedAt(updatedAt, t)}
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={recommendedQuery.isFetching || isRefreshingCandidates || Boolean(refreshJobId)}
            onClick={() => void handleRefreshCandidates()}
            className="h-8 cursor-pointer gap-1.5 rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] font-medium uppercase tracking-[0.05em] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
          >
            <RefreshCw
              className={`size-3.5 ${
                recommendedQuery.isFetching || isRefreshingCandidates || refreshJobId
                  ? "animate-spin text-[#0069d3] dark:text-[#388efa]"
                  : ""
              }`}
            />
            <span>
              {refreshPercent !== null
                ? `${t("refreshRecommendations")} (${refreshPercent}%)`
                : t("refreshRecommendations")}
            </span>
          </Button>
        </div>
      </div>

      <MatchingProgressBar
        jobId={refreshJobId}
        isRefreshing={isRefreshingCandidates || (recommendedQuery.isFetching && candidates.length > 0)}
        refreshError={refreshError}
        completedToken={refreshCompletedToken}
        onJobReady={() => {
          void refetchCandidatesKeepOld().finally(() => {
            setRefreshJobId(null);
          });
        }}
        onProgressChange={setRefreshPercent}
        onClose={() => {
          setRefreshJobId(null);
          setRefreshError(null);
        }}
      />

      {/* Content */}
      {recommendedQuery.isLoading ? (
        <div className="space-y-3">
          <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("loadingRecommendedFreelancers")}
          </p>
          <RecommendedFreelancersSkeleton />
        </div>
      ) : recommendedQuery.isError ? (
        <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[#090a0c]/15 px-6 py-10 text-center dark:border-white/15">
          <p className="text-sm font-medium text-[#090a0c] dark:text-[#f0f2f5]">
            {t("loadRecommendedFreelancersFailed")}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void recommendedQuery.refetch()}
            className="mt-3 h-8 cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
          >
            {t("retry")}
          </Button>
        </div>
      ) : candidates.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7]/50 px-6 py-10 text-center dark:border-white/15 dark:bg-[#1a1d21]/50">
          <UserRound className="mb-2.5 size-8 text-[#686c72] dark:text-[#9a9fa5]" />
          <p className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
            {t("emptyRecommendedFreelancersTitle")}
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
            {t("emptyRecommendedFreelancersDesc")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {candidates.map((candidate) => {
            const name = candidate.displayName || t("freelancerFallback");
            const scorePercent = Math.round(candidate.score * 100);
            const skillsPercent = Math.round(
              candidate.components.skills * 100,
            );
            const semanticPercent = Math.round(
              candidate.components.semantic * 100,
            );
            const visibleSkills = candidate.skills.slice(0, MAX_VISIBLE_SKILLS);
            const extraSkillsCount = Math.max(
              0,
              candidate.skills.length - visibleSkills.length,
            );
            const canClickExplanation = Boolean(
              candidate.recommendationId && canViewExplanation,
            );
            const isMessaging = messagingUserId === candidate.userId;

            return (
              <div
                key={candidate.profileId}
                className="flex flex-col justify-between space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/40 p-4 dark:border-white/10 dark:bg-[#1a1d21]/40"
              >
                <div className="space-y-3">
                  {/* Top Row: Avatar + Name + Match Badge */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div
                      onClick={() => handleOpenProfile(candidate)}
                      className="flex min-w-0 cursor-pointer items-center gap-3"
                    >
                      <Avatar className="size-10 shrink-0 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                        <AvatarImage
                          src={candidate.avatarUrl ?? undefined}
                          alt={name}
                        />
                        <AvatarFallback className="rounded-none bg-[#f4f5f7] font-mono text-xs font-semibold text-[#090a0c] dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
                          {name.slice(0, 1).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                          {name}
                        </h3>
                        <p className="truncate text-xs text-[#686c72] dark:text-[#9a9fa5]">
                          {candidate.title || t("freelancerFallback")}
                        </p>
                      </div>
                    </div>

                    {/* Match Score Badge */}
                    <button
                      type="button"
                      disabled={!canClickExplanation}
                      onClick={() => {
                        if (canClickExplanation) {
                          handleOpenExplanation(candidate);
                        }
                      }}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-2 py-0.5 font-mono text-[11px] font-medium text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] ${
                        canClickExplanation
                          ? "cursor-pointer hover:border-[#0069d3] hover:text-[#0069d3] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                          : ""
                      }`}
                    >
                      <span className="tabular-nums">
                        {t("matchScore", { score: scorePercent })}
                      </span>
                      {canClickExplanation && (
                        <span className="text-[10px] text-[#686c72] underline dark:text-[#9a9fa5]">
                          {t("details")}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Quick Sub-scores */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    <span>
                      {t("skillsMatch")}:{" "}
                      <strong className="font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                        {skillsPercent}%
                      </strong>
                    </span>
                    <span className="opacity-40">•</span>
                    <span>
                      {t("semanticMatch")}:{" "}
                      <strong className="font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                        {semanticPercent}%
                      </strong>
                    </span>
                  </div>

                  {/* Skills Chips */}
                  {visibleSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {visibleSkills.map((skill) => (
                        <span
                          key={skill.name}
                          className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] px-2 py-0.5 font-mono text-[10px] text-[#4b5563] dark:border-white/10 dark:bg-[#121416] dark:text-[#c7ccd2]"
                        >
                          {skill.name}
                        </span>
                      ))}
                      {extraSkillsCount > 0 && (
                        <span className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] px-2 py-0.5 font-mono text-[10px] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                          {t("moreSkills", { count: extraSkillsCount })}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[#090a0c]/12 pt-2 dark:border-white/10">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenProfile(candidate)}
                    className="h-8 cursor-pointer gap-1.5 rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] font-medium uppercase tracking-[0.04em] hover:bg-[#ffffff] dark:border-white/15 dark:hover:bg-[#121416]"
                  >
                    <Eye className="size-3.5" />
                    <span>{t("viewProfile")}</span>
                  </Button>

                  {canCreateConversation && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isMessaging}
                      onClick={() => void handleMessageCandidate(candidate)}
                      className="h-8 cursor-pointer gap-1.5 rounded-none border border-[#090a0c] bg-[#090a0c] px-3 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                    >
                      {isMessaging ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <MessageSquare className="size-3.5" />
                      )}
                      <span>{t("messageCandidate")}</span>
                    </Button>
                  )}

                  {canClickExplanation && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenExplanation(candidate)}
                      className="ml-auto h-8 cursor-pointer rounded-none px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                    >
                      {t("details")}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={dismissingId === candidate.profileId}
                    onClick={() => void handleDismissCandidate(candidate.profileId)}
                    className="h-8 cursor-pointer rounded-none px-2 font-mono text-[10px] uppercase tracking-[0.04em] text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                  >
                    {dismissingId === candidate.profileId ? "..." : t("hideCandidate")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AI Match Explanation Dialog */}
      <RecommendationExplanationDialog
        open={explanationModal.open}
        onOpenChange={(open) =>
          setExplanationModal((prev) => ({ ...prev, open }))
        }
        recommendationId={explanationModal.recommendationId}
        jobTitle={explanationModal.candidateName}
        components={explanationModal.components}
        matchScore={explanationModal.matchScore}
        variant="freelancer"
      />

      {/* Freelancer Profile Sheet */}
      <FreelancerProfileSheet
        key={selectedCandidate?.profileId ?? "none"}
        open={profileSheetOpen}
        onOpenChange={setProfileSheetOpen}
        profileId={selectedCandidate?.profileId ?? null}
        initialData={
          selectedCandidate
            ? {
                displayName: selectedCandidate.displayName,
                avatarUrl: selectedCandidate.avatarUrl,
                title: selectedCandidate.title,
                freelancerId: selectedCandidate.userId,
              }
            : undefined
        }
      />
    </section>
  );
}
