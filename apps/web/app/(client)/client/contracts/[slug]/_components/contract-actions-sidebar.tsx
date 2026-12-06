"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  FileCheck,
  ListChecks,
  MessageSquare,
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import { Badge } from "@repo/ui/components/shadcn/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { toastError } from "@repo/ui/components/shadcn/toast";
import { useActionPermission } from "@/hooks/use-action-permission";
import { paymentApiRequest } from "@/apiRequests/payment";
import type {
  ContractDetailType,
  SharedFileType,
  StripeConnectStatusResponseType,
} from "@shared/types";

interface ContractActionsSidebarProps {
  contract: ContractDetailType;
  isFreelancer: boolean;
  basePath?: string;
  pdfFile?: SharedFileType | null;
  isStartingChat?: boolean;
  isSigning?: boolean;
  onMessageCounterparty: () => void;
  onOpenSignConfirm: () => void;
  onOpenEditContract?: () => void;
  onOpenAddMilestone?: () => void;
  onOpenConfirmComplete: () => void;
  onOpenConfirmCancel: () => void;
  onOpenFundHold?: () => void;
  onOpenConfirmReject?: () => void;
}

export function ContractActionsSidebar({
  contract,
  isFreelancer,
  basePath = "/client",
  isStartingChat = false,
  isSigning = false,
  onMessageCounterparty,
  onOpenSignConfirm,
  onOpenConfirmComplete,
  onOpenConfirmCancel,
  onOpenFundHold,
  onOpenConfirmReject,
}: ContractActionsSidebarProps) {
  const t = useTranslations("contractDetail");
  const tWorkspace = useTranslations("contractWorkspace");
  const tSidebar = useTranslations("contractWorkspace.sidebar");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("contractStatus");
  const tRole = useTranslations("roleName");
  const { can } = useActionPermission();

  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [isGettingOnboardingLink, setIsGettingOnboardingLink] = useState(false);
  const canSignContract = can("PATCH", "/api/contracts/:id/sign");
  const canCompleteContract = can("PATCH", "/api/contracts/:id/complete");
  const canCancelContract = can("PATCH", "/api/contracts/:id/cancel");
  const canRejectContract = can("PATCH", "/api/contracts/:id/reject");
  const canCreateConversation = can("POST", "/api/conversations");
  const canFundContractHold = can(
    "POST",
    "/api/payments/contracts/:contractId/fund-hold/intent",
  );
  const canGetConnectStatus = can("GET", "/api/payments/connect/status");
  const canViewMilestones = can("GET", "/api/contracts/:contractId/milestones");
  const milestonesHref = `${basePath}/contracts/${encodeURIComponent(contract.slug || String(contract.id))}/milestones`;

  const shouldCheckStripeOnboarding =
    isFreelancer &&
    !contract.signedByFreelancer &&
    (contract.status === "AWAITING_PAYMENT" ||
      contract.status === "PENDING_SIGN") &&
    canGetConnectStatus;

  const { data: connectStatus, isLoading: isConnectLoading } =
    useQuery<StripeConnectStatusResponseType>({
      queryKey: ["stripe-connect-status"],
      queryFn: async () => {
        const res = await paymentApiRequest.getConnectStatus();
        return res.data;
      },
      enabled: shouldCheckStripeOnboarding,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
    });

  const isStripeOnboardingReady = Boolean(
    connectStatus?.isConnected && connectStatus?.payoutsEnabled,
  );
  const needsStripeOnboarding =
    shouldCheckStripeOnboarding &&
    !isConnectLoading &&
    !isStripeOnboardingReady;

  const handleConnectStripe = async () => {
    setIsGettingOnboardingLink(true);
    try {
      const returnUrl = window.location.href;
      const res = await paymentApiRequest.getOnboardingLink(returnUrl);
      if (res.data?.onboardingUrl) {
        window.location.href = res.data.onboardingUrl;
        return;
      }
      toastError({ message: "Could not create Stripe onboarding link." });
    } catch {
      toastError({ message: "Failed to connect Stripe. Please try again." });
    } finally {
      setIsGettingOnboardingLink(false);
    }
  };

  const handleSignClick = () => {
    if (isFreelancer && shouldCheckStripeOnboarding && !isStripeOnboardingReady) {
      setIsOnboardingModalOpen(true);
      return;
    }
    onOpenSignConfirm();
  };

  const canSign =
    (isFreelancer
      ? contract.status === "PENDING_SIGN" &&
      contract.signedByClient &&
      !contract.signedByFreelancer
      : contract.status === "PENDING_SIGN" && !contract.signedByClient) &&
    canSignContract;

  const waitingForClientSignature =
    isFreelancer &&
    contract.status === "PENDING_SIGN" &&
    !contract.signedByClient;

  const canFundHold =
    !isFreelancer &&
    contract.status === "AWAITING_PAYMENT" &&
    Boolean(onOpenFundHold) &&
    canFundContractHold;

  const milestones = Array.isArray(contract.milestones)
    ? contract.milestones
    : [];

  const hasUnsettledMilestones =
    milestones.length === 0 ||
    milestones.some(
      (m) => m.paymentStatus !== "RELEASED" && m.paymentStatus !== "REFUNDED"
    );

  const hasReleasedMilestone = milestones.some(
    (m) => m.paymentStatus === "RELEASED"
  );

  const isReadyToComplete =
    contract.status === "ACTIVE" &&
    !hasUnsettledMilestones &&
    hasReleasedMilestone;

  const canComplete =
    !isFreelancer &&
    canCompleteContract &&
    isReadyToComplete;

  const canReject =
    isFreelancer &&
    (contract.status === "PENDING_SIGN" ||
      contract.status === "AWAITING_PAYMENT") &&
    Boolean(onOpenConfirmReject) &&
    canRejectContract;

  const canCancel =
    contract.status !== "COMPLETED" &&
    contract.status !== "CANCELLED" &&
    contract.status !== "DISPUTED" &&
    contract.status !== "REJECTED" &&
    contract.status !== "EXPIRED" &&
    (!isFreelancer || contract.status === "ACTIVE") &&
    !isReadyToComplete &&
    canCancelContract;

  const targetRoleName = isFreelancer ? tRole("CLIENT") : tRole("FREELANCER");

  // Get status color
  const getStatusBadge = () => {
    switch (contract.status) {
      case "ACTIVE":
        return (
          <Badge className="rounded-none border border-emerald-500/30 bg-emerald-50 font-mono text-[10px] uppercase tracking-[0.06em] text-emerald-800 shadow-none hover:bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300">
            {tStatus("ACTIVE")}
          </Badge>
        );
      case "PENDING_SIGN":
        return (
          <Badge className="rounded-none border border-amber-500/30 bg-amber-50 font-mono text-[10px] uppercase tracking-[0.06em] text-amber-800 shadow-none hover:bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300">
            {tStatus("PENDING_SIGN")}
          </Badge>
        );
      case "COMPLETED":
        return (
          <Badge className="rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 font-mono text-[10px] uppercase tracking-[0.06em] text-[#0069d3] shadow-none hover:bg-[#0069d3]/10 dark:border-[#388efa]/30 dark:bg-[#388efa]/10 dark:text-[#388efa]">
            {tStatus("COMPLETED")}
          </Badge>
        );
      case "DISPUTED":
        return (
          <Badge className="rounded-none border border-amber-500/30 bg-amber-50 font-mono text-[10px] uppercase tracking-[0.06em] text-amber-800 shadow-none hover:bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300">
            {tStatus("DISPUTED")}
          </Badge>
        );
      case "CANCELLED":
        return (
          <Badge className="rounded-none border border-rose-500/30 bg-rose-50 font-mono text-[10px] uppercase tracking-[0.06em] text-rose-800 shadow-none hover:bg-rose-50 dark:bg-rose-950/60 dark:text-rose-300">
            {tStatus("CANCELLED")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="rounded-none font-mono text-[10px] uppercase tracking-[0.06em]">
            {tStatus(contract.status) || contract.status}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 font-sans dark:border-white/10 dark:bg-[#121416]">
      {/* ── Status & Summary ── */}
      <div className="border-b border-[#090a0c]/12 pb-4 dark:border-white/10">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
            {tSidebar("contractStatus")}
          </span>
          {getStatusBadge()}
        </div>

        {/* Signatures status pill */}
        <div className="mt-3.5 space-y-2 rounded-none border border-[#090a0c]/10 bg-[#f4f5f7]/60 p-2.5 text-xs dark:border-white/10 dark:bg-[#1a1d21]/60">
          <div className="flex items-center justify-between">
            <span className="text-[#686c72] dark:text-[#9a9fa5]">
              {tSidebar("clientSignature")}
            </span>
            {contract.signedByClient ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" /> {tSidebar("signed")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#686c72] dark:text-[#9a9fa5]">
                <Clock className="size-3.5" /> {tSidebar("pending")}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#686c72] dark:text-[#9a9fa5]">
              {tSidebar("freelancerSignature")}
            </span>
            {contract.signedByFreelancer ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" /> {tSidebar("signed")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#686c72] dark:text-[#9a9fa5]">
                <Clock className="size-3.5" /> {tSidebar("pending")}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Action Buttons ── */}
      <div className="space-y-2.5">
        <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
          {tSidebar("actionsTitle")}
        </span>
        {/* 1. Authorize Escrow Hold (Client while AWAITING_PAYMENT) */}
        {canFundHold && (
          <div className="space-y-1.5">
            <Button
              onClick={onOpenFundHold}
              className="h-10 w-full cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              <CreditCard className="mr-2 size-4" />
              {tSidebar("fundContractEscrow")}
            </Button>
            <p className="text-[11px] leading-snug text-[#686c72] dark:text-[#9a9fa5]">
              {tSidebar("fundEscrowHint")}
            </p>
          </div>
        )}

        {contract.status === "PENDING_SIGN" && contract.holdPaymentIntentId && (
          <div className="rounded-none border border-[#0069D3]/25 bg-[#0069D3]/5 px-3 py-2 text-[11px] text-[#4b5563] dark:border-[#388efa]/25 dark:bg-[#388efa]/10 dark:text-[#c7ccd2]">
            <span className="block font-semibold text-[#0069D3] dark:text-[#388efa]">
              {tSidebar("escrowHoldAuthorized")}
            </span>
            {tSidebar("escrowHoldDetail", {
              count: contract.holdMilestoneIds?.length ?? 1,
            })}
          </div>
        )}

        {/* 2. Freelancer Stripe Onboarding Gate */}
        {needsStripeOnboarding && (
          <div className="space-y-2 rounded-none border border-amber-500/30 bg-amber-50/70 p-3 dark:bg-amber-950/30">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-0.5 text-[11px] leading-snug">
                <p className="font-medium text-amber-900 dark:text-amber-200">
                  {tSidebar("stripeRequiredTitle")}
                </p>
                <p className="text-amber-800/85 dark:text-amber-300/80">
                  {tSidebar("stripeRequiredDesc")}
                </p>
              </div>
            </div>
            <Button
              type="button"
              disabled={isGettingOnboardingLink}
              onClick={() => void handleConnectStripe()}
              className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-none bg-amber-600 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-white transition-colors hover:bg-amber-700"
            >
              {isGettingOnboardingLink ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : null}
              <span>{tSidebar("completeStripeOnboarding")}</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        )}

        {/* 3. Sign Contract Button */}
        {canSign && (
          <Button
            onClick={handleSignClick}
            disabled={
              isSigning ||
              (shouldCheckStripeOnboarding && isConnectLoading)
            }
            className="h-10 w-full cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            {isSigning || (shouldCheckStripeOnboarding && isConnectLoading) ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <FileCheck className="mr-2 size-4" />
            )}
            {t("signAction")}
          </Button>
        )}

        {waitingForClientSignature && (
          <div className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3 py-2 text-[11px] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
            {tSidebar("waitingClientSign")}
          </div>
        )}

        {/* 5. Direct Milestones Workspace Shortcut */}
        {canViewMilestones && (
          <Button
            asChild
            variant="outline"
            className="h-9 w-full cursor-pointer justify-between rounded-none border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] hover:border-[#0069d3] hover:bg-[#f4f5f7] hover:text-[#0069d3] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
          >
            <Link href={milestonesHref}>
              <span className="inline-flex items-center gap-2">
                <ListChecks className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
                <span>{tWorkspace("breadcrumbMilestone")}</span>
              </span>
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}

        {/* 6. Message Counterparty */}
        {canCreateConversation && (
          <Button
            variant="outline"
            onClick={onMessageCounterparty}
            disabled={isStartingChat}
            className="h-9 w-full cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21]"
          >
            {isStartingChat ? (
              <Loader2 className="mr-2 size-3.5 animate-spin" />
            ) : (
              <MessageSquare className="mr-2 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
            )}
            {t("messageRole", { role: targetRoleName })}
          </Button>
        )}
      </div>

      {/* ── Secondary / Lifecycle Actions ── */}
      {(canComplete || canCancel || canReject) && (
        <div className="space-y-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
          {canComplete && (
            <Button
              variant="outline"
              onClick={onOpenConfirmComplete}
              className="h-8 w-full cursor-pointer rounded-none border-emerald-500/40 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
            >
              <ShieldCheck className="mr-1.5 size-3.5 text-emerald-600" />
              {t("completeContract")}
            </Button>
          )}

          {canReject && (
            <Button
              variant="ghost"
              onClick={onOpenConfirmReject}
              className="h-8 w-full cursor-pointer rounded-none font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40"
            >
              <XCircle className="mr-1.5 size-3.5 text-rose-500" />
              {tSidebar("declineOffer")}
            </Button>
          )}

          {canCancel && (
            <Button
              variant="outline"
              onClick={onOpenConfirmCancel}
              className="h-9 w-full cursor-pointer rounded-none border-rose-500/40 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/60 dark:hover:bg-rose-950/40"
            >
              <XCircle className="mr-1.5 size-4 text-rose-500" />
              {t("cancelContract")}
            </Button>
          )}
        </div>
      )}

      <AlertDialog
        open={isOnboardingModalOpen}
        onOpenChange={setIsOnboardingModalOpen}
      >
        <AlertDialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertCircle className="size-5 shrink-0" />
              {tSidebar("onboardingModalTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="pt-1 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {tSidebar("onboardingModalDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isGettingOnboardingLink}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isGettingOnboardingLink}
              onClick={(e) => {
                e.preventDefault();
                void handleConnectStripe();
              }}
              className="rounded-none bg-[#0069D3] font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-[#0055b3] dark:bg-[#388efa] dark:text-[#090a0c]"
            >
              {isGettingOnboardingLink ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 size-4" />
              )}
              {tSidebar("connectStripeNow")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
