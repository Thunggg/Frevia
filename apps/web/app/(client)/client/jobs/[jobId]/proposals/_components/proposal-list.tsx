"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import "@/app/components/home-landing.css";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  FileText,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from "@/components/icons";
import { EditorialPagination } from "@/components/editorial-pagination";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";

import { accountProfileApi } from "@/apiRequests/account-profile";
import {
  extractProposalData,
  proposalApiRequest,
} from "@/apiRequests/proposal";
import { ApiFail } from "@/lib/http";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { ClientJobProposalCardsSkeleton } from "@/components/skeletons/shared-feature-skeletons";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/shadcn/tabs";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  VerificationStatus,
  type ClientJobProposalType,
  type SubmittedProposalStatusType,
} from "@shared/types";
import { FreelancerProfileSheet } from "@/app/(client)/_components/freelancer-profile-sheet";
import { ProposalDetailSheet } from "./proposal-detail-sheet";
import { CreateContractDialog } from "../../../../contracts/_components/create-contract-dialog";
import { VerifiedBadge } from "@/components/verified-badge";
import { useActionPermission } from "@/hooks/use-action-permission";

type ProposalStatus = SubmittedProposalStatusType;
type StatusFilter = "ALL" | ProposalStatus;

// Các trạng thái khách hàng có thể từ chối / tuyển.
const ACTIONABLE_STATUSES: ProposalStatus[] = ["SUBMITTED"];

type ClientProposal = {
  id: number;
  status: ProposalStatus;
  coverLetter: string;
  bidAmount: number;
  deliveryDays: number;
  submittedAt: string;
  freelancer: {
    id: number;
    profileId: number;
    displayName: string;
    avatarUrl: string | null;
    title: string | null;
    verified: boolean;
  };
};

const PAGE_SIZE = 10;

function toClientProposal(
  proposal: ClientJobProposalType,
  noCoverLetter: string,
): ClientProposal {
  const profile = proposal.freelancer.profile;
  return {
    id: proposal.id,
    status: proposal.status as ProposalStatus,
    coverLetter: proposal.coverLetter ?? noCoverLetter,
    bidAmount: proposal.bidAmount ?? 0,
    deliveryDays: proposal.deliveryDays ?? 0,
    submittedAt: String(proposal.submittedAt),
    freelancer: {
      id: proposal.freelancer.id,
      profileId: profile?.id ?? proposal.freelancer.id,
      displayName: profile?.displayName ?? proposal.freelancer.email,
      avatarUrl: profile?.avatarUrl ?? null,
      title: profile?.freelancerProfile?.title ?? null,
      verified: profile?.freelancerProfile?.idVerified ?? false,
    },
  };
}

function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const tStatus = useTranslations("proposalStatus");

  const colorClass =
    status === "HIRED"
      ? "text-[#0069D3] dark:text-blue-400"
      : status === "SUBMITTED"
        ? "text-amber-600 dark:text-amber-400"
        : status === "REJECTED"
          ? "text-rose-600 dark:text-rose-400"
          : "text-muted-foreground";

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] ${colorClass}`}
    >
      <span className="size-1.5 rounded-none bg-current" />
      {tStatus(status)}
    </span>
  );
}

function ProposalListSkeleton() {
  return <ClientJobProposalCardsSkeleton />;
}

function ProposalEmptyState({ filtered }: { filtered: boolean }) {
  const t = useTranslations("clientProposals");

  return (
    <div className="flex flex-col items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-6 py-16 text-center font-sans">
      <div className="flex size-10 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg-muted)]">
        <FileText className="size-5" />
      </div>
      <h2 className="mt-3 text-sm font-semibold text-[var(--lp-fg)]">
        {filtered ? t("emptyFilteredTitle") : t("emptyTitle")}
      </h2>
      <p className="mt-1 max-w-sm text-xs text-[var(--lp-fg-muted)]">
        {filtered ? t("emptyFilteredHint") : t("emptyHint")}
      </p>
    </div>
  );
}

export function ProposalList({
  jobId,
  jobTitle,
  hiringType,
  positionsRequired,
  positionsFilled,
  jobStatus,
}: {
  jobId: number;
  jobTitle: string;
  hiringType?: "SINGLE" | "MULTIPLE";
  positionsRequired?: number;
  positionsFilled?: number;
  jobStatus?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("clientProposals");
  const tDetail = useTranslations("jobDetailClient");
  const tStatus = useTranslations("proposalStatus");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const required = positionsRequired ?? 1;
  const filled = positionsFilled ?? 0;
  const isFilled = filled >= required;
  const cannotHireMore =
    isFilled || (jobStatus !== undefined && jobStatus !== "OPEN");

  const money = (value: number) =>
    format.number(value, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });

  const submittedDate = (value: string) =>
    format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [sortBy, setSortBy] = useState<string>("newest");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<ClientProposal | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);
  const [contractingProposal, setContractingProposal] = useState<ClientProposal | null>(null);
  const [isKYCDialogOpen, setIsKYCDialogOpen] = useState(false);
  const [isCheckingKyc, setIsCheckingKyc] = useState(false);

  const handleHireProposalClick = async (proposal: ClientProposal) => {
    if (isCheckingKyc) return;
    setIsCheckingKyc(true);
    try {
      const status = await accountProfileApi.getIdentityStatus();
      if (status.data?.status !== VerificationStatus.APPROVED) {
        setIsKYCDialogOpen(true);
        return;
      }
    } catch {
      // Fail-open nếu backend lỗi; API vẫn kiểm tra ở server.
    } finally {
      setIsCheckingKyc(false);
    }
    setContractingProposal(proposal);
  };

  // Freelancer profile sheet
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [selectedProfileData, setSelectedProfileData] = useState<{
    displayName?: string | null;
    avatarUrl?: string | null;
    title?: string | null;
    freelancerId?: number;
  } | undefined>(undefined);

  // Proposal detail sheet
  const [proposalSheetOpen, setProposalSheetOpen] = useState(false);
  const [selectedProposalId, setSelectedProposalId] = useState<number | null>(null);
  const [selectedProposalData, setSelectedProposalData] = useState<ClientProposal | null>(null);

  const { can } = useActionPermission();
  const canViewSubmitted =
    can("GET", "/api/jobs/:jobId/proposals") ||
    can("GET", "/api/proposals/jobs/:jobId/submitted");
  const canViewDetail = can("GET", "/api/proposals/:id/client");
  const canAccept = can("PATCH", "/api/proposals/:id/accept");
  const canReject = can("PATCH", "/api/proposals/:id/reject");
  const canCreateContract = can("POST", "/api/contracts");

  const handleOpenFreelancerProfile = (
    profileId: number,
    data?: {
      displayName?: string | null;
      avatarUrl?: string | null;
      title?: string | null;
      freelancerId?: number;
    },
  ) => {
    setSelectedProfileId(profileId);
    setSelectedProfileData(data);
    setProfileSheetOpen(true);
  };

  const handleOpenProposalDetail = (proposal: ClientProposal) => {
    if (!canViewDetail) {
      toastError({ message: t("viewDetailAccessDenied") });
      return;
    }
    setSelectedProposalId(proposal.id);
    setSelectedProposalData(proposal);
    setProposalSheetOpen(true);
  };

  const proposalsQuery = useQuery({
    queryKey: ["client-job-proposals", jobId, page, status],
    enabled: canViewSubmitted,
    queryFn: () =>
      proposalApiRequest
        .getClientJobProposals(jobId, {
          page,
          limit: PAGE_SIZE,
          status: status === "ALL" ? undefined : status,
        })
        .then(extractProposalData),
  });

  const rawProposals = useMemo(
    () =>
      (proposalsQuery.data?.data ?? []).map((proposal) =>
        toClientProposal(proposal, t("noCoverLetter")),
      ),
    [proposalsQuery.data, t],
  );

  const proposals = useMemo(() => {
    let list = [...rawProposals];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.freelancer.displayName.toLowerCase().includes(q) ||
          p.freelancer.title?.toLowerCase().includes(q) ||
          p.coverLetter.toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => {
      if (sortBy === "newest") {
        return (
          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
        );
      }
      if (sortBy === "oldest") {
        return (
          new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
        );
      }
      if (sortBy === "bid_asc") {
        return (a.bidAmount ?? 0) - (b.bidAmount ?? 0);
      }
      if (sortBy === "bid_desc") {
        return (b.bidAmount ?? 0) - (a.bidAmount ?? 0);
      }
      if (sortBy === "delivery_asc") {
        return (a.deliveryDays ?? 0) - (b.deliveryDays ?? 0);
      }
      return 0;
    });

    return list;
  }, [rawProposals, sortBy, searchQuery]);
  const totalItems = proposalsQuery.data?.totalItems ?? 0;
  const totalPages = proposalsQuery.data?.totalPages ?? 0;

  const changeFilter = (value: string) => {
    setStatus(value as StatusFilter);
    setPage(1);
  };

  const rejectProposal = async () => {
    if (!rejecting) return;
    if (!canReject) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    setIsRejecting(true);
    try {
      await proposalApiRequest.reject(rejecting.id);
      await queryClient.invalidateQueries({
        queryKey: ["client-job-proposals", jobId],
      });
      toastSuccess({ message: t("rejected") });
      setRejecting(null);
    } catch (error) {
      const message =
        error instanceof ApiFail
          ? error.response.error.message
          : t("rejectFailed");
      toastError({ message });
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <div className="frevia-landing flex min-h-full flex-col bg-[var(--lp-bg)] pb-[calc(5rem+env(safe-area-inset-bottom))] font-sans text-[var(--lp-fg)]">
      <main className="flex-1 font-sans">
        <DashboardPageHeader
          title={jobTitle}
          breadcrumb={
            <nav className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              <Link
                href="/client/jobs"
                className="font-medium hover:text-[var(--lp-fg)]"
              >
                {t("breadcrumbJobs")}
              </Link>
              <span className="text-[var(--lp-ring)]">/</span>
              <Link
                href={`/client/jobs/${jobId}`}
                className="max-w-[240px] truncate font-medium hover:text-[var(--lp-fg)]"
              >
                {jobTitle}
              </Link>
              <span className="text-[var(--lp-ring)]">/</span>
              <span className="font-semibold text-[var(--lp-fg)]">
                {t("breadcrumbProposals")}
              </span>
            </nav>
          }
          meta={
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--lp-fg-muted)]">
              {hiringType === "SINGLE" ? (
                <span>{t("hiringTypeSingleBadge")}</span>
              ) : hiringType === "MULTIPLE" ? (
                <span>
                  {t("hiringTypeMultipleBadge", { filled, required })}
                </span>
              ) : null}
              {isFilled ? (
                <>
                  <span className="opacity-40">•</span>
                  <span className="font-medium text-[var(--lp-accent)]">
                    {t("jobFilledBadge", { filled, required })}
                  </span>
                </>
              ) : jobStatus && jobStatus !== "OPEN" ? (
                <>
                  <span className="opacity-40">•</span>
                  <span>{t("jobClosedBadge")}</span>
                </>
              ) : null}
            </div>
          }
        />

        <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-10">
          {/* Filter Tabs & Search / Sort Bar */}
          <div className="flex flex-col gap-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-1.5 xl:flex-row xl:items-center xl:justify-between">
            <Tabs value={status} onValueChange={changeFilter}>
              <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-none bg-transparent p-0 font-sans">
                <TabsTrigger
                  value="ALL"
                  className="cursor-pointer rounded-none px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--lp-fg-muted)] data-[state=active]:bg-[var(--lp-surface-alt)] data-[state=active]:font-semibold data-[state=active]:text-[var(--lp-fg)] data-[state=active]:shadow-none"
                >
                  {t("allTab", { count: totalItems })}
                </TabsTrigger>
                {(
                  [
                    "SUBMITTED",
                    "HIRED",
                    "REJECTED",
                    "WITHDRAWN",
                    "EXPIRED",
                  ] as const
                ).map((item) => (
                  <TabsTrigger
                    key={item}
                    value={item}
                    className="cursor-pointer rounded-none px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--lp-fg-muted)] data-[state=active]:bg-[var(--lp-surface-alt)] data-[state=active]:font-semibold data-[state=active]:text-[var(--lp-fg)] data-[state=active]:shadow-none"
                  >
                    {tStatus(item)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-2 self-start md:self-auto">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
                <Input
                  type="text"
                  placeholder={t("searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 w-44 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] pr-3 pl-8 text-xs shadow-none focus-visible:border-[var(--lp-accent)] focus-visible:ring-0 sm:w-52"
                />
              </div>

              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="h-8 cursor-pointer gap-1.5 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-3 font-mono text-[11px] font-medium shadow-none">
                  <SlidersHorizontal className="size-3 shrink-0 text-[var(--lp-fg-muted)]" />
                  <SelectValue placeholder={t("sortPlaceholder")} />
                </SelectTrigger>
                <SelectContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] font-sans text-xs dark:border-white/12 dark:bg-[#121416]">
                  <SelectItem value="newest">{t("sortNewest")}</SelectItem>
                  <SelectItem value="oldest">{t("sortOldest")}</SelectItem>
                  <SelectItem value="bid_asc">{t("sortBidAsc")}</SelectItem>
                  <SelectItem value="bid_desc">{t("sortBidDesc")}</SelectItem>
                  <SelectItem value="delivery_asc">
                    {t("sortDeliveryAsc")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Proposals List */}
          <div className="mt-5 space-y-3">
            {!canViewSubmitted ? (
              <div className="flex flex-col items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-6 py-14 text-center font-sans">
                <FileText className="mb-3 size-8 text-[var(--lp-fg-muted)]" />
                <p className="text-sm font-semibold text-[var(--lp-fg)]">
                  {t("accessDenied")}
                </p>
              </div>
            ) : proposalsQuery.isLoading ? (
              <ProposalListSkeleton />
            ) : proposalsQuery.isError ? (
              <div className="flex flex-col items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-6 py-16 text-center">
                <h2 className="text-sm font-semibold text-[var(--lp-fg)]">
                  {t("loadFailedTitle")}
                </h2>
                <p className="mt-1 text-xs text-[var(--lp-fg-muted)]">
                  {t("loadFailedHint")}
                </p>
                <Button
                  className="mt-4 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.06em]"
                  variant="outline"
                  size="sm"
                  onClick={() => void proposalsQuery.refetch()}
                >
                  {t("retry")}
                </Button>
              </div>
            ) : proposals.length === 0 ? (
              <ProposalEmptyState filtered={status !== "ALL"} />
            ) : (
              proposals.map((proposal) => {
                const isActionable = ACTIONABLE_STATUSES.includes(
                  proposal.status,
                );
                return (
                  <div
                    key={proposal.id}
                    className="flex flex-col justify-between rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 font-sans transition-colors hover:border-[var(--lp-accent)]"
                  >
                    {/* Top Freelancer Row + Right Bid */}
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div
                        onClick={() =>
                          handleOpenFreelancerProfile(
                            proposal.freelancer.profileId,
                            {
                              displayName: proposal.freelancer.displayName,
                              avatarUrl: proposal.freelancer.avatarUrl,
                              title: proposal.freelancer.title,
                              freelancerId: proposal.freelancer.id,
                            },
                          )
                        }
                        className="flex min-w-0 cursor-pointer items-start gap-3"
                      >
                        <Avatar
                          size="default"
                          className="size-10 shrink-0 rounded-none border border-[var(--lp-ring)]"
                        >
                          <AvatarImage
                            src={proposal.freelancer.avatarUrl ?? undefined}
                            alt={proposal.freelancer.displayName}
                          />
                          <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs font-semibold text-[var(--lp-fg)]">
                            {proposal.freelancer.displayName
                              .slice(0, 1)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-semibold text-[var(--lp-fg)] hover:text-[var(--lp-accent)] sm:text-base">
                              {proposal.freelancer.displayName}
                            </h2>
                            {proposal.freelancer.verified ? (
                              <VerifiedBadge size="xs" />
                            ) : null}
                            <ProposalStatusBadge status={proposal.status} />
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--lp-fg-muted)]">
                            {proposal.freelancer.title ??
                              t("freelancerFallback")}
                          </p>
                        </div>
                      </div>

                      {/* Right Bid Amount & Delivery Days */}
                      <div className="flex shrink-0 items-baseline justify-between gap-1 sm:flex-col sm:items-end sm:justify-start">
                        <span className="font-mono text-lg font-bold tabular-nums text-[var(--lp-fg)]">
                          {money(proposal.bidAmount)}
                        </span>
                        {proposal.deliveryDays > 0 && (
                          <span className="font-mono text-xs text-[var(--lp-fg-muted)]">
                            {tDetail("deliveryDaysPill", {
                              days: proposal.deliveryDays,
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Cover Letter preview */}
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--lp-fg-sub)] sm:text-sm">
                      {proposal.coverLetter}
                    </p>

                    {/* Bottom Row: Submitted date & Action Buttons */}
                    <div className="mt-4 flex flex-col gap-3 border-t border-[var(--lp-ring)] pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-mono text-xs text-[var(--lp-fg-muted)]">
                        {t("submittedAt", {
                          date: submittedDate(proposal.submittedAt),
                        })}
                      </span>

                      {/* Action buttons */}
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canViewDetail ? (
                          <Button
                            type="button"
                            variant={isActionable ? "outline" : "default"}
                            size="sm"
                            className={
                              isActionable
                                ? "h-8 cursor-pointer rounded-none border-[var(--lp-ring)] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em]"
                                : "h-8 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                            }
                            onClick={() => handleOpenProposalDetail(proposal)}
                          >
                            {t("viewProposal")}
                          </Button>
                        ) : null}

                        {isActionable ? (
                          <>
                            {canAccept && canCreateContract ? (
                              <Button
                                type="button"
                                size="sm"
                                className="h-8 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                                onClick={() => void handleHireProposalClick(proposal)}
                                disabled={cannotHireMore || isCheckingKyc}
                                title={
                                  cannotHireMore
                                    ? t("jobFilledDisabled")
                                    : undefined
                                }
                              >
                                {t("hire")}
                              </Button>
                            ) : null}

                            {canReject ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 cursor-pointer rounded-none border-destructive/30 px-3 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-destructive hover:text-destructive"
                                onClick={() => setRejecting(proposal)}
                              >
                                {t("reject")}
                              </Button>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination */}
          <EditorialPagination
            currentPage={page}
            totalPages={totalPages}
            totalResults={totalItems}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            isLoading={proposalsQuery.isFetching}
            className="mt-6 border-t border-[var(--lp-ring)] pt-4"
          />
        </div>
      </main>

      {/* Reject Confirmation Dialog */}
      <AlertDialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => !open && setRejecting(null)}
      >
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <div className="px-1">
              <AlertDialogTitle className="font-sans text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("rejectTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 font-sans text-xs leading-normal text-[#686c72] dark:text-[#9a9fa5]">
                {t("rejectHint", {
                  name: rejecting?.freelancer.displayName ?? "",
                })}
              </AlertDialogDescription>
            </div>

            <div className="mt-1 flex flex-col gap-2">
              <button
                type="button"
                disabled={isRejecting}
                onClick={(event) => {
                  event.preventDefault();
                  void rejectProposal();
                }}
                className="group flex w-full cursor-pointer items-center justify-between rounded-none border border-red-500/30 bg-red-50 px-3.5 py-2.5 text-red-600 transition-colors outline-none hover:bg-red-100 disabled:opacity-50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-900/50"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-none bg-red-100 text-red-600 dark:bg-red-900/60 dark:text-red-400">
                    {isRejecting ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <X className="size-3.5" />
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.05em]">
                    {t("rejectTitle")}
                  </span>
                </div>
                <ChevronRight className="size-3.5 text-red-400 transition-all group-hover:translate-x-0.5 group-hover:text-red-600" />
              </button>

              <AlertDialogCancel
                disabled={isRejecting}
                className="group m-0 flex h-auto w-full cursor-pointer items-center justify-between rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3.5 py-2.5 text-[#090a0c] transition-colors outline-none hover:bg-[#e8eaee] disabled:opacity-50 dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-none bg-[#ffffff] text-[#686c72] dark:bg-[#121416] dark:text-[#9a9fa5]">
                    <X className="size-3.5" />
                  </div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em]">
                    {tCommon("cancel")}
                  </span>
                </div>
                <ChevronRight className="size-3.5 text-[#686c72] transition-all group-hover:translate-x-0.5 group-hover:text-[#090a0c] dark:text-[#9a9fa5] dark:group-hover:text-[#f0f2f5]" />
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Slide-over proposal detail sheet */}
      <ProposalDetailSheet
        proposalId={selectedProposalId}
        jobId={jobId}
        open={proposalSheetOpen}
        onOpenChange={setProposalSheetOpen}
        cannotHireMore={cannotHireMore}
        initialProposal={selectedProposalData}
        onAccept={(id) => {
          if (!canCreateContract) return;
          const p =
            rawProposals.find((item) => item.id === id) ??
            selectedProposalData;
          if (p) {
            setProposalSheetOpen(false);
            void handleHireProposalClick(p);
          }
        }}
        onReject={async (id) => {
          const p =
            rawProposals.find((item) => item.id === id) ??
            selectedProposalData;
          if (p) {
            setRejecting(p);
            setProposalSheetOpen(false);
          }
        }}
      />

      {/* Modal create contract & hire */}
      <CreateContractDialog
        open={!!contractingProposal}
        onOpenChange={(open) => !open && setContractingProposal(null)}
        proposal={contractingProposal}
        jobId={jobId}
        jobTitle={jobTitle}
      />

      {/* Slide-over full freelancer profile sheet */}
      <FreelancerProfileSheet
        open={profileSheetOpen}
        onOpenChange={setProfileSheetOpen}
        profileId={selectedProfileId}
        initialData={selectedProfileData}
      />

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
