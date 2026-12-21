"use client";

import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  XCircle,
} from "@/components/icons";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/shadcn/dropdown-menu";
import type { ContractDetailType } from "@shared/types";
import { CONTRACT_STATUSES } from "../../_components";

interface ContractDetailHeaderProps {
  contract: ContractDetailType;
  isFreelancer: boolean;
  t: (key: string, values?: Record<string, string | number>) => string;
  tStatus: (status: string) => string;
  isStartingChat: boolean;
  onMessageCounterparty: () => void;
  onOpenEditContract: () => void;
  onOpenFullAgreement: () => void;
  onOpenConfirmComplete: () => void;
  onOpenConfirmCancel: () => void;
}

export function ContractDetailHeader({
  contract,
  isFreelancer,
  t,
  tStatus,
  isStartingChat,
  onMessageCounterparty,
  onOpenEditContract,
  onOpenFullAgreement,
  onOpenConfirmComplete,
  onOpenConfirmCancel,
}: ContractDetailHeaderProps) {
  const tWorkspace = useTranslations("contractWorkspace");
  const hasUnsettledMilestones =
    Array.isArray(contract.milestones) &&
    contract.milestones.some(
      (m) => m.paymentStatus !== "RELEASED" && m.paymentStatus !== "REFUNDED"
    );

  const getTopStatusBadge = () => {
    switch (contract.status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0069d3] dark:border-[#388efa]/35 dark:bg-[#388efa]/15 dark:text-[#388efa]">
            {tStatus("ACTIVE")}
          </span>
        );
      case "PENDING_SIGN":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
            {tStatus("PENDING_SIGN")}
          </span>
        );
      case "AWAITING_PAYMENT":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-none border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-400/10 dark:text-indigo-300">
            {tStatus("AWAITING_PAYMENT")}
          </span>
        );
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-none border border-[#0069d3]/25 bg-[#f4f5f7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#1a1d21] dark:text-[#388efa]">
            {tStatus("COMPLETED")}
          </span>
        );
      case "CANCELLED":
      case "REJECTED":
      case "EXPIRED":
      case "DISPUTED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
            {(CONTRACT_STATUSES as readonly string[]).includes(contract.status)
              ? tStatus(contract.status)
              : contract.status}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
            {contract.status}
          </span>
        );
    }
  };

  return (
    <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 font-sans dark:border-white/10 dark:bg-[#121416]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5] sm:text-3xl">
            {contract.job?.title || t("agreementFallback")}
          </h1>
        </div>

        {/* Action Menu (...) */}
        <div className="flex items-center gap-2">
          {getTopStatusBadge()}

          <Button
            variant="outline"
            size="sm"
            onClick={onMessageCounterparty}
            disabled={isStartingChat}
            className="h-9 rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21] gap-1.5 cursor-pointer"
          >
            {isStartingChat ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <MessageSquare className="size-3.5" />
            )}
            {isFreelancer
              ? tWorkspace("chatWithClient")
              : tWorkspace("chatWithFreelancer")}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-9 rounded-none border-[#090a0c]/15 bg-transparent text-[#686c72] hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:border-white/15 dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21] dark:hover:text-[#f0f2f5] cursor-pointer"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="w-48 rounded-none border-[#090a0c]/15 bg-[#ffffff] p-1 dark:border-white/12 dark:bg-[#121416]"
            >
              {!isFreelancer &&
                contract.status === "PENDING_SIGN" &&
                !contract.signedByClient && (
                  <DropdownMenuItem
                    onClick={onOpenEditContract}
                    className="cursor-pointer rounded-none text-xs font-medium"
                  >
                    <FileText className="mr-2 size-3.5 text-[#0069D3] dark:text-[#388efa]" />
                    {t("editContractTerms")}
                  </DropdownMenuItem>
                )}

              <DropdownMenuItem
                onClick={onOpenFullAgreement}
                className="cursor-pointer rounded-none text-xs font-medium"
              >
                <FileText className="mr-2 size-3.5" />
                {t("viewFullAgreement")}
              </DropdownMenuItem>

              {!isFreelancer &&
                contract.status === "ACTIVE" &&
                !hasUnsettledMilestones && (
                  <DropdownMenuItem
                    onClick={onOpenConfirmComplete}
                    className="cursor-pointer rounded-none text-xs font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="mr-2 size-3.5" />
                    {t("completeContract")}
                  </DropdownMenuItem>
                )}

              {contract.status !== "COMPLETED" &&
                contract.status !== "CANCELLED" &&
                contract.status !== "REJECTED" &&
                contract.status !== "EXPIRED" &&
                (!isFreelancer || contract.status === "ACTIVE") && (
                  <DropdownMenuItem
                    onClick={onOpenConfirmCancel}
                    className="cursor-pointer rounded-none text-xs font-medium text-red-600 dark:text-red-400"
                  >
                    <XCircle className="mr-2 size-3.5" />
                    {t("cancelContract")}
                  </DropdownMenuItem>
                )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

