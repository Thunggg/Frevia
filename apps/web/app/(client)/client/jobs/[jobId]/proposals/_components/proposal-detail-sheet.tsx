"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@repo/ui/components/shadcn/sheet";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { VerifiedBadge } from "@/components/verified-badge";
import { FreelancerProfileSheet } from "@/app/(client)/_components/freelancer-profile-sheet";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  DollarSign,
  FileText,
  Loader2,
  MessageSquare,
  UserRound,
  X,
} from "@/components/icons";
import {
  extractProposalData,
  proposalApiRequest,
} from "@/apiRequests/proposal";
import { useCreateConversation } from "@/hooks/use-conversation";
import { ApiFail } from "@/lib/http";
import { useActionPermission } from "@/hooks/use-action-permission";
import type {
  ClientProposalDetailType,
  SubmittedProposalStatusType,
} from "@shared/types";

export interface ProposalDetailSheetProps {
  proposalId: number | null;
  jobId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cannotHireMore?: boolean;
  initialProposal?: {
    id: number;
    jobId?: number;
    freelancerId?: number;
    coverLetter: string;
    bidAmount: number;
    deliveryDays: number;
    status: SubmittedProposalStatusType;
    submittedAt: string | Date;
    freelancer: {
      id: number;
      displayName: string;
      avatarUrl: string | null;
      title: string | null;
      verified: boolean;
      profileId?: number | null;
    };
  } | null;
  onAccept?: (proposalId: number) => Promise<void> | void;
  onReject?: (proposalId: number) => Promise<void> | void;
}

export function ProposalDetailSheet({
  proposalId,
  jobId,
  open,
  onOpenChange,
  cannotHireMore,
  initialProposal,
  onAccept,
  onReject,
}: ProposalDetailSheetProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("clientProposals");
  const tRole = useTranslations("roleName");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const money = (value: number | null) =>
    value === null
      ? tCommon("notSet")
      : format.number(value, {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        });

  const formatDate = (value: string | Date | null) =>
    value
      ? format.dateTime(new Date(value), {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : tCommon("notSet");

  const [confirmReject, setConfirmReject] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const createConversation = useCreateConversation();
  const [isStartingChat, setIsStartingChat] = useState(false);

  const { can } = useActionPermission();
  const canViewDetail = can("GET", "/api/proposals/:id/client");
  const canCreateContract = can("POST", "/api/contracts");
  const canAccept =
    can("PATCH", "/api/proposals/:id/accept") &&
    (onAccept ? canCreateContract : true);
  const canReject = can("PATCH", "/api/proposals/:id/reject");
  const canCreateConversation = can("POST", "/api/conversations");

  const proposalQuery = useQuery<ClientProposalDetailType>({
    queryKey: ["client-proposal-detail", proposalId],
    queryFn: () =>
      proposalApiRequest.getClientDetail(proposalId!).then(extractProposalData),
    enabled: open && !!proposalId && canViewDetail,
  });

  const detail = proposalQuery.data;

  // Fallback to initialProposal while loading
  const freelancer = detail?.freelancer ?? (initialProposal?.freelancer ? {
    id: initialProposal.freelancer.id,
    email: "",
    profile: {
      displayName: initialProposal.freelancer.displayName,
      avatarUrl: initialProposal.freelancer.avatarUrl,
      freelancerProfile: {
        title: initialProposal.freelancer.title,
        idVerified: initialProposal.freelancer.verified,
      },
    },
  } : null);

  const displayName =
    freelancer?.profile?.displayName ||
    initialProposal?.freelancer.displayName ||
    tRole("FREELANCER");
  const avatarUrl =
    freelancer?.profile?.avatarUrl || initialProposal?.freelancer.avatarUrl;
  const title =
    freelancer?.profile?.freelancerProfile?.title ||
    initialProposal?.freelancer.title ||
    tRole("FREELANCER");
  const isVerified =
    freelancer?.profile?.freelancerProfile?.idVerified ??
    initialProposal?.freelancer.verified ??
    false;
  const freelancerUserId = freelancer?.id ?? initialProposal?.freelancer.id;
  const freelancerProfileId =
    detail?.freelancer?.profile?.id ??
    initialProposal?.freelancer.profileId ??
    freelancerUserId;

  const handleMessageFreelancer = async () => {
    if (!freelancerUserId) return;
    setIsStartingChat(true);
    try {
      const conv = await createConversation.mutateAsync(freelancerUserId);
      onOpenChange(false);
      router.push(`/client/conversations/${conv.slug ?? conv.id}`);
    } catch {
      onOpenChange(false);
      router.push(`/client/conversations?userId=${freelancerUserId}`);
    } finally {
      setIsStartingChat(false);
    }
  };

  const status = detail?.status || initialProposal?.status || "SUBMITTED";
  // Khách hàng còn có thể từ chối / tuyển trên trạng thái này.
  const isActionable = status === "SUBMITTED";
  const isJobFilled =
    cannotHireMore ||
    (detail?.job != null &&
      detail.job.positionsFilled >= detail.job.positionsRequired);
  const bidAmount = detail?.bidAmount ?? initialProposal?.bidAmount ?? 0;
  const deliveryDays =
    detail?.deliveryDays ?? initialProposal?.deliveryDays ?? 0;
  const submittedAt =
    detail?.submittedAt || initialProposal?.submittedAt || null;
  const coverLetter =
    detail?.coverLetter || initialProposal?.coverLetter || "";
  const jobTitle = detail?.job?.title;

  const handleReject = async () => {
    if (!proposalId) return;
    if (!canReject) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    setIsRejecting(true);
    try {
      if (onReject) {
        await onReject(proposalId);
      } else {
        await proposalApiRequest.reject(proposalId);
        await queryClient.invalidateQueries({
          queryKey: ["client-proposal-detail", proposalId],
        });
        await queryClient.invalidateQueries({
          queryKey: ["client-job-proposals", jobId],
        });
        toastSuccess({ message: t("rejected") });
      }
      setConfirmReject(false);
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("rejectFailed"),
      });
    } finally {
      setIsRejecting(false);
    }
  };

  const handleAccept = async () => {
    if (!proposalId) return;
    if (!canAccept) {
      toastError({ message: t("noPermissionAction") });
      return;
    }
    setIsAccepting(true);
    try {
      if (onAccept) {
        await onAccept(proposalId);
      } else {
        await proposalApiRequest.accept(proposalId);
        await queryClient.invalidateQueries({
          queryKey: ["client-proposal-detail", proposalId],
        });
        await queryClient.invalidateQueries({
          queryKey: ["client-job-proposals", jobId],
        });
        toastSuccess({ message: t("hired") });
      }
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("acceptFailed"),
      });
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          closeLabel={tCommon("close")}
          className="z-50 flex w-full flex-col gap-0 overflow-hidden border-l border-[#090a0c]/15 bg-[#ffffff] p-0 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-xl md:max-w-2xl"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{t("sheetTitle", { id: proposalId ?? "" })}</SheetTitle>
            <SheetDescription>{t("sheetDescription")}</SheetDescription>
          </SheetHeader>

          {/* Top Header Bar */}
          <div className="flex items-center justify-between border-b border-[#090a0c]/12 px-6 py-4 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("proposalOf", { name: displayName })}
              </h2>
            </div>

            {submittedAt && (
              <p className="flex items-center gap-1 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                <CalendarDays className="size-3.5" />
                <span>{formatDate(submittedAt)}</span>
              </p>
            )}
          </div>

          {!canViewDetail ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center font-sans">
              <FileText className="mb-3 size-10 text-[#686c72] dark:text-[#9a9fa5]" />
              <p className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("viewDetailAccessDenied")}
              </p>
            </div>
          ) : (
            <>
              {/* Scrollable Content */}
              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Freelancer Header Row */}
            <div className="flex items-start justify-between gap-4 border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
              <div
                className="group flex cursor-pointer items-center gap-3"
                onClick={() => setProfileSheetOpen(true)}
              >
                <Avatar className="size-12 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]">
                  <AvatarImage src={avatarUrl ?? undefined} alt={displayName} />
                  <AvatarFallback className="rounded-none font-mono text-xs font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                    {displayName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-semibold text-[#090a0c] transition-colors group-hover:text-[#0069D3] dark:text-[#f0f2f5] dark:group-hover:text-[#388efa]">
                      {displayName}
                    </h3>
                    {isVerified && <VerifiedBadge size="xs" />}
                  </div>
                  <p className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    {title}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {freelancerUserId && canCreateConversation && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 cursor-pointer gap-1.5 rounded-none border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.05em] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
                    disabled={isStartingChat}
                    onClick={() => void handleMessageFreelancer()}
                  >
                    {isStartingChat ? (
                      <Loader2 className="size-3.5 animate-spin text-[#0069D3] dark:text-[#388efa]" />
                    ) : (
                      <MessageSquare className="size-3.5 text-[#0069D3] dark:text-[#388efa]" />
                    )}
                    <span>
                      {isStartingChat ? t("opening") : t("message")}
                    </span>
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 cursor-pointer gap-1 rounded-none border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.05em] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
                  onClick={() => setProfileSheetOpen(true)}
                >
                  <UserRound className="size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                  <span>{t("profile")}</span>
                </Button>
              </div>
            </div>

            {/* Key Proposal Metrics - Minimal & Uncluttered (No nested boxes) */}
            <div className="grid grid-cols-2 gap-4 border-b border-[#090a0c]/12 pb-5 dark:border-white/10 sm:grid-cols-3">
              <div>
                <p className="flex items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  <DollarSign className="size-3.5" />
                  {t("proposedBid")}
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                  {money(bidAmount)}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  <Clock className="size-3.5" />
                  {t("deliveryTime")}
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("deliveryDays", { count: deliveryDays })}
                </p>
              </div>

              {jobTitle && (
                <div className="col-span-2 sm:col-span-1">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("appliedFor")}
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]" title={jobTitle}>
                    {jobTitle}
                  </p>
                </div>
              )}
            </div>

            {/* Cover Letter - Clean Text Typography (No heavy box or background) */}
            <div className="space-y-2">
              <h4 className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                {t("coverLetterHeading")}
              </h4>
              <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
                {coverLetter || t("noCoverLetter")}
              </div>
            </div>
          </div>

              {/* Action Footer Bar */}
              {isActionable && (canReject || canAccept) ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#090a0c]/12 bg-[#f4f5f7] px-6 py-3.5 dark:border-white/10 dark:bg-[#1a1d21]">
                  {canReject ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 cursor-pointer rounded-none border-red-500/30 bg-transparent px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                      onClick={() => setConfirmReject(true)}
                      disabled={isAccepting || isRejecting}
                    >
                      <X className="mr-1.5 size-3.5" />
                      {t("reject")}
                    </Button>
                  ) : null}

                  <div className="ml-auto flex items-center gap-2">
                    {isJobFilled ? (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        {t("jobFilledDisabled")}
                      </span>
                    ) : null}

                    {canAccept ? (
                      <Button
                        size="sm"
                        className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                        onClick={() => void handleAccept()}
                        disabled={
                          isAccepting ||
                          isRejecting ||
                          isJobFilled
                        }
                        title={isJobFilled ? t("jobFilledDisabled") : undefined}
                      >
                        {isAccepting ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Check className="mr-1.5 size-3.5" />
                        )}
                        {t("hire")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Đề xuất đã được tuyển: hợp đồng được tạo tự động khi tuyển. */}
              {status === "HIRED" ? (
                <div className="flex items-center justify-between gap-3 border-t border-[#090a0c]/12 bg-[#f4f5f7] px-6 py-3.5 dark:border-white/10 dark:bg-[#1a1d21]">
                  <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    {t("hiredHint")}
                  </p>
                  <Button
                    asChild
                    size="sm"
                    className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                  >
                    <Link href="/client/contracts">
                      <FileText className="mr-1.5 size-3.5" />
                      {t("viewContract")}
                    </Link>
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Reject Confirmation Dialog */}
      <AlertDialog open={confirmReject} onOpenChange={setConfirmReject}>
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <div className="px-1">
              <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("rejectTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 text-xs leading-normal text-[#686c72] dark:text-[#9a9fa5]">
                {t("notSelectedHint")}
              </AlertDialogDescription>
            </div>

            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                disabled={isRejecting}
                onClick={(event) => {
                  event.preventDefault();
                  void handleReject();
                }}
                className="group flex w-full cursor-pointer items-center justify-between rounded-none border border-red-500/30 bg-red-50 px-4 py-2.5 text-red-600 transition-colors outline-none hover:bg-red-100 disabled:opacity-50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-900/50"
              >
                <div className="flex items-center gap-2">
                  {isRejecting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <X className="size-3.5" />
                  )}
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.05em]">
                    {t("rejectTitle")}
                  </span>
                </div>
                <ChevronRight className="size-3.5 opacity-60" />
              </button>

              <AlertDialogCancel
                disabled={isRejecting}
                className="m-0 flex h-auto w-full cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#090a0c] transition-colors outline-none hover:bg-[#e8eaee] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
              >
                {tCommon("cancel")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Embedded Freelancer Profile Sheet */}
      <FreelancerProfileSheet
        open={profileSheetOpen}
        onOpenChange={setProfileSheetOpen}
        profileId={freelancerProfileId ?? null}
        initialData={{
          displayName,
          avatarUrl: avatarUrl ?? null,
          title,
          freelancerId: freelancerUserId,
        }}
      />
    </>
  );
}
