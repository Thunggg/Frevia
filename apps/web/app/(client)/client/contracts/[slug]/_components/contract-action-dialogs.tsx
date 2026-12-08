"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  XCircle,
} from "@/components/icons";
import { Trash2 } from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { FreelancerProfileSheet } from "@/app/(client)/_components/freelancer-profile-sheet";
import type { ContractDetailType } from "@shared/types";

interface ContractActionDialogsProps {
  contract: ContractDetailType;
  isFreelancer: boolean;
  clientName: string;
  freelancerName: string;
  avatarUrl?: string | null;
  freelancerId?: number;
  money: (amount: number | string, currency?: string) => string;
  contractStatusText: string;

  // Profile Sheet
  profileSheetOpen: boolean;
  onOpenProfileSheetChange: (open: boolean) => void;

  // Full Agreement Sheet
  fullContractOpen: boolean;
  onOpenFullContractChange: (open: boolean) => void;

  // Sign Confirmation
  confirmSign: boolean;
  onConfirmSignChange: (open: boolean) => void;
  isSigning: boolean;
  onSign: () => void;

  // Complete Confirmation
  confirmComplete: boolean;
  onConfirmCompleteChange: (open: boolean) => void;
  isCompleting: boolean;
  onComplete: () => void;

  // Cancel Confirmation
  confirmCancel: boolean;
  onConfirmCancelChange: (open: boolean) => void;
  isCancelling: boolean;
  onCancel: () => void;

  // Freelancer Reject Confirmation
  confirmReject: boolean;
  onConfirmRejectChange: (open: boolean) => void;
  rejectReason: string;
  onRejectReasonChange: (reason: string) => void;
  isRejecting: boolean;
  onReject: () => void;

  // Milestone Delete Confirmation
  milestoneToDelete?: { id: number; title: string } | null;
  onMilestoneToDeleteChange?: (milestone: { id: number; title: string } | null) => void;
  isDeletingMilestone?: boolean;
  onDeleteMilestoneConfirm?: () => void;
}

export function ContractActionDialogs({
  contract,
  isFreelancer,
  clientName,
  freelancerName,
  avatarUrl,
  freelancerId,
  money,
  contractStatusText,

  profileSheetOpen,
  onOpenProfileSheetChange,

  fullContractOpen,
  onOpenFullContractChange,

  confirmSign,
  onConfirmSignChange,
  isSigning,
  onSign,

  confirmComplete,
  onConfirmCompleteChange,
  isCompleting,
  onComplete,

  confirmCancel,
  onConfirmCancelChange,
  isCancelling,
  onCancel,

  confirmReject,
  onConfirmRejectChange,
  rejectReason,
  onRejectReasonChange,
  isRejecting,
  onReject,

  milestoneToDelete,
  onMilestoneToDeleteChange,
  isDeletingMilestone,
  onDeleteMilestoneConfirm,
}: ContractActionDialogsProps) {
  const t = useTranslations("contractDetail");
  const tDialogs = useTranslations("contractWorkspace.dialogs");
  const tCommon = useTranslations("common");
  const totalContractAmount = contract.totalAmount;

  const fundedMilestones = useMemo(
    () =>
      (contract.milestones ?? []).filter(
        (m) => (m.paymentStatus || "PENDING") === "FUNDED",
      ),
    [contract.milestones],
  );

  const inProgressFundedMilestones = useMemo(
    () =>
      fundedMilestones.filter(
        (m) =>
          m.status === "IN_PROGRESS" ||
          m.status === "CHANGES_REQUESTED" ||
          m.status === "SUBMITTED",
      ),
    [fundedMilestones],
  );

  const unstartedFundedMilestones = useMemo(
    () =>
      fundedMilestones.filter(
        (m) =>
          m.status !== "IN_PROGRESS" &&
          m.status !== "CHANGES_REQUESTED" &&
          m.status !== "SUBMITTED",
      ),
    [fundedMilestones],
  );

  const inProgressTotal = useMemo(
    () =>
      inProgressFundedMilestones.reduce(
        (sum, m) => sum + Number(m.amount || 0),
        0,
      ),
    [inProgressFundedMilestones],
  );

  const unstartedTotal = useMemo(
    () =>
      unstartedFundedMilestones.reduce(
        (sum, m) => sum + Number(m.amount || 0),
        0,
      ),
    [unstartedFundedMilestones],
  );

  const allFundedTotal = useMemo(
    () =>
      fundedMilestones.reduce(
        (sum, m) => sum + Number(m.amount || 0),
        0,
      ),
    [fundedMilestones],
  );

  return (
    <>
      {/* Sheet: View Full Contract Agreement */}
      <Sheet open={fullContractOpen} onOpenChange={onOpenFullContractChange}>
        <SheetContent
          side="right"
          closeLabel={tCommon("close")}
          className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-lg md:max-w-xl"
        >
          <div>
            <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
              <div className="flex items-center gap-2 text-[#090a0c] dark:text-[#f0f2f5]">
                <FileText className="size-5 text-[#0069D3] dark:text-[#388efa]" />
                <SheetTitle className="text-lg font-semibold">
                  {t("agreementTitle", { id: contract.id })}
                </SheetTitle>
              </div>
              <SheetDescription className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {contract.job?.title}
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-4 pt-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3 dark:border-white/10 dark:bg-[#1a1d21]">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("totalAmount")}
                  </span>
                  <span className="font-mono font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                    {money(totalContractAmount)}
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("statusLabel")}
                  </span>
                  <span className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                    {contractStatusText}
                  </span>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("termsTitle")}
                </span>
                <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/40 p-4 text-xs leading-relaxed text-[#4b5563] dark:border-white/10 dark:bg-[#1a1d21]/40 dark:text-[#c7ccd2]">
                  {contract.terms || t("defaultFullTerms")}
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Dialog: Confirm Sign Contract */}
      <AlertDialog open={confirmSign} onOpenChange={onConfirmSignChange}>
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("signAction")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {t.rich("signHint", {
                amount: money(totalContractAmount),
                name: isFreelancer ? clientName : freelancerName,
                strong: (chunks) => (
                  <span className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                    {chunks}
                  </span>
                ),
              })}
            </AlertDialogDescription>
            <div className="mt-2 flex flex-col gap-2">
              <Button
                disabled={isSigning}
                onClick={onSign}
                className="w-full cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              >
                {isSigning ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="mr-1.5 size-3.5" />
                )}
                {t("confirmSign")}
              </Button>
              <AlertDialogCancel
                disabled={isSigning}
                className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              >
                {tCommon("cancel")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Confirm Complete Contract */}
      <AlertDialog
        open={confirmComplete}
        onOpenChange={onConfirmCompleteChange}
      >
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("completeContract")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {t("completeHint")}
            </AlertDialogDescription>
            <div className="mt-2 flex flex-col gap-2">
              <Button
                disabled={isCompleting}
                onClick={onComplete}
                className="w-full cursor-pointer rounded-none bg-emerald-600 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-emerald-700"
              >
                {isCompleting ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1.5 size-3.5" />
                )}
                {t("markCompleted")}
              </Button>
              <AlertDialogCancel
                disabled={isCompleting}
                className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              >
                {tCommon("cancel")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Confirm Cancel Contract */}
      <AlertDialog open={confirmCancel} onOpenChange={onConfirmCancelChange}>
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("cancelContract")}
            </AlertDialogTitle>

            {isFreelancer ? (
              <div className="space-y-2 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                <p>{tDialogs("cancelFreelancerConfirm")}</p>
                {fundedMilestones.length > 0 && (
                  <div className="rounded-none border border-amber-500/25 bg-amber-500/5 p-3 text-amber-700 dark:text-amber-400">
                    <p className="mb-0.5 font-semibold">
                      {tDialogs("escrowRefundNoticeTitle")}
                    </p>
                    <p>
                      {tDialogs("escrowRefundNoticeDesc", {
                        amount: money(allFundedTotal),
                      })}
                    </p>
                  </div>
                )}
              </div>
            ) : contract.status === "ACTIVE" && fundedMilestones.length > 0 ? (
              <div className="space-y-2.5 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                <p>{tDialogs("cancelClientSettlementIntro")}</p>
                <div className="space-y-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3 dark:border-white/10 dark:bg-[#1a1d21]">
                  {inProgressFundedMilestones.length > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#090a0c] dark:text-[#f0f2f5]">
                        {tDialogs("inProgressReleased", {
                          name: freelancerName,
                        })}
                      </span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {money(inProgressTotal)}
                      </span>
                    </div>
                  )}
                  {unstartedFundedMilestones.length > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#090a0c] dark:text-[#f0f2f5]">
                        {tDialogs("unstartedRefunded")}
                      </span>
                      <span className="font-mono font-semibold text-[#0069D3] dark:text-[#388efa]">
                        {money(unstartedTotal)}
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                  {tDialogs("disputeInsteadHint")}
                </p>
              </div>
            ) : (
              <AlertDialogDescription className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {t("cancelHint")}
              </AlertDialogDescription>
            )}

            <div className="mt-2 flex flex-col gap-2">
              <Button
                disabled={isCancelling}
                onClick={onCancel}
                className="w-full cursor-pointer rounded-none bg-red-600 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-red-700"
              >
                {isCancelling ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <XCircle className="mr-1.5 size-3.5" />
                )}
                {t("confirmCancel")}
              </Button>
              <AlertDialogCancel
                disabled={isCancelling}
                className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              >
                {t("goBack")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Embedded Freelancer Profile Sheet */}
      {!isFreelancer && (
        <FreelancerProfileSheet
          open={profileSheetOpen}
          onOpenChange={onOpenProfileSheetChange}
          profileId={freelancerId ?? null}
          initialData={{
            displayName: freelancerName,
            avatarUrl: avatarUrl ?? null,
            title: null,
            freelancerId,
          }}
        />
      )}

      {/* Freelancer Reject Offer Confirmation */}
      <AlertDialog
        open={confirmReject}
        onOpenChange={onConfirmRejectChange}
      >
        <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col items-center space-y-3 text-center">
            <div className="flex size-12 items-center justify-center rounded-none border border-rose-500/30 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
              <XCircle className="size-6" />
            </div>
            <AlertDialogTitle className="text-lg font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {tDialogs("declineTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {tDialogs("declineDescription")}
            </AlertDialogDescription>

            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => onRejectReasonChange(e.target.value)}
              placeholder={tDialogs("declinePlaceholder")}
              className="w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-3 py-2 text-xs text-[#090a0c] focus:border-[#0069D3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
            />

            <div className="flex w-full flex-col gap-2 pt-2">
              <Button
                disabled={isRejecting}
                onClick={onReject}
                className="h-10 w-full cursor-pointer rounded-none bg-rose-600 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-rose-700"
              >
                {isRejecting ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <XCircle className="mr-1.5 size-4" />
                )}
                {tDialogs("confirmDecline")}
              </Button>
              <AlertDialogCancel
                disabled={isRejecting}
                className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              >
                {t("goBack")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Confirm Delete Milestone */}
      <AlertDialog
        open={Boolean(milestoneToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeletingMilestone) {
            onMilestoneToDeleteChange?.(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <AlertDialogTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("deleteMilestone")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {t("deleteMilestoneHint", {
                title: milestoneToDelete?.title ?? "",
              })}
            </AlertDialogDescription>
            <div className="mt-2 flex flex-col gap-2">
              <Button
                variant="destructive"
                disabled={isDeletingMilestone}
                onClick={onDeleteMilestoneConfirm}
                className="w-full cursor-pointer rounded-none bg-rose-600 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-rose-700"
              >
                {isDeletingMilestone ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="mr-1.5 size-3.5" />
                )}
                {t("deleteMilestone")}
              </Button>
              <AlertDialogCancel
                disabled={isDeletingMilestone}
                className="w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              >
                {tCommon("cancel")}
              </AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
