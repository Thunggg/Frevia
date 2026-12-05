"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { CheckCircle2, FileText } from "@/components/icons";
import { ClientProfileSheet } from "@/components/profile/client-profile-sheet";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import type { ContractDetailType } from "@shared/types";

interface ContractPartiesOverviewProps {
  contract: ContractDetailType;
  isFreelancer: boolean;
  clientName: string;
  clientAvatarUrl?: string | null;
  freelancerName: string;
  avatarUrl?: string | null;
  money: (amount: number | string, currency?: string) => string;
  t: (key: string, values?: Record<string, string | number>) => string;
  tRole: (role: string) => string;
  onOpenEditContract: () => void;
  onOpenProfileSheet: () => void;
  onOpenFullAgreement: () => void;
}

export function ContractPartiesOverview({
  contract,
  isFreelancer,
  clientName,
  clientAvatarUrl,
  freelancerName,
  avatarUrl,
  money,
  t,
  tRole,
  onOpenEditContract,
  onOpenProfileSheet,
  onOpenFullAgreement,
}: ContractPartiesOverviewProps) {
  const tWorkspace = useTranslations("contractWorkspace");
  const [clientProfileOpen, setClientProfileOpen] = useState(false);
  const clientFee =
    Number(contract.clientPlatformFee) ||
    Math.round(Number(contract.totalAmount) * 0.03 * 100) / 100;

  const freelancerFee =
    Math.round(Number(contract.totalAmount) * 0.05 * 100) / 100;

  return (
    <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 font-sans dark:border-white/10 dark:bg-[#121416]">
      {/* Header: Title & Edit Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border/60 gap-3">
        <h2 className="text-base font-bold text-foreground">
          {t("detailsTitle")}
        </h2>

        {!isFreelancer &&
          contract.status === "PENDING_SIGN" &&
          !contract.signedByClient && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenEditContract}
              className="h-8 cursor-pointer gap-1.5 self-start rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21] sm:self-auto"
            >
              <FileText className="size-3.5 text-[#0069D3] dark:text-[#388efa]" />
              {t("editContract")}
            </Button>
          )}
      </div>

      {/* Grid of Details */}
      <div className="grid grid-cols-1 gap-6 pt-5 md:grid-cols-2">
        {/* Left Subcolumn */}
        <div className="space-y-4">
          {/* Job Link */}
          <div className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/60 p-3 dark:border-white/10 dark:bg-[#1a1d21]/60">
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
              {t("jobLabel")}
            </span>
            <Link
              href={
                isFreelancer
                  ? `/freelancer/jobs/${contract.job?.slug || contract.jobId}`
                  : `/client/jobs/${contract.jobId}`
              }
              className="mt-1 inline-block line-clamp-2 text-sm font-semibold text-[#0069D3] hover:underline dark:text-[#388efa]"
            >
              {contract.job?.title || t("viewJobPosting")}
            </Link>
          </div>

          {/* Counterparty & Parties info */}
          <div className="grid grid-cols-2 gap-3">
            {/* Client Info */}
            <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3 dark:border-white/10 dark:bg-[#121416]">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                {tRole("CLIENT")}
              </span>
              <button
                type="button"
                onClick={() => setClientProfileOpen(true)}
                className="group mt-2 flex w-full cursor-pointer items-center gap-2 text-left"
              >
                <Avatar className="size-7 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                  <AvatarImage src={clientAvatarUrl || undefined} />
                  <AvatarFallback className="rounded-none font-mono text-[10px] font-bold">
                    {clientName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[#090a0c] transition-colors group-hover:text-[#0069d3] dark:text-[#f0f2f5] dark:group-hover:text-[#388efa]">
                    {clientName}
                  </span>
                  <span className="block truncate font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                    ID #{contract.clientId}
                  </span>
                </div>
              </button>
            </div>

            {/* Freelancer Info */}
            <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3 dark:border-white/10 dark:bg-[#121416]">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                {tRole("FREELANCER")}
              </span>
              <div
                onClick={onOpenProfileSheet}
                className="group mt-2 flex cursor-pointer items-center gap-2"
              >
                <Avatar className="size-7 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                  <AvatarImage src={avatarUrl || undefined} />
                  <AvatarFallback className="rounded-none font-mono text-[10px] font-bold">
                    {freelancerName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[#090a0c] transition-colors group-hover:text-[#0069D3] dark:text-[#f0f2f5] dark:group-hover:text-[#388efa]">
                    {freelancerName}
                  </span>
                  <span className="block truncate font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                    ID #{contract.freelancerId}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Total Budget & Payment Method */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3 dark:border-white/10 dark:bg-[#121416]">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                {t("totalAmount")}
              </span>
              <span className="mt-1 block font-mono text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {money(contract.totalAmount)}
              </span>
            </div>

            <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3 dark:border-white/10 dark:bg-[#121416]">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                {t("paymentMethod")}
              </span>
              <span className="mt-1 block text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {tWorkspace("escrowProtection")}
              </span>
            </div>
          </div>

          {/* Platform Fee Breakdown */}
          <div className="space-y-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/50 p-3.5 dark:border-white/10 dark:bg-[#1a1d21]/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {tWorkspace("platformFees")}
              </span>
              <span className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                {tWorkspace("platformFeesRatio")}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="flex items-center justify-between rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-2 dark:border-white/10 dark:bg-[#121416]">
                <div>
                  <span className="block text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {tWorkspace("clientFeeLabel")}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                    {money(clientFee)}
                  </span>
                </div>
                {contract.clientFeeStatus === "PAID" ? (
                  <span className="inline-flex items-center gap-1 rounded-none border border-emerald-500/30 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                    <CheckCircle2 className="size-3" /> {tWorkspace("feePaid")}
                  </span>
                ) : contract.holdPaymentIntentId ? (
                  <span className="inline-flex items-center gap-1 rounded-none border border-[#0069d3]/30 bg-[#0069D3]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0069D3] dark:text-[#388efa]">
                    {tWorkspace("feeHeld")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
                    {tWorkspace("feeAwaitingHold")}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-2 dark:border-white/10 dark:bg-[#121416]">
                <div>
                  <span className="block text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {tWorkspace("freelancerFeeLabel")}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                    {money(freelancerFee)}
                  </span>
                </div>
                {contract.freelancerFeeStatus === "PAID" ? (
                  <span className="inline-flex items-center gap-1 rounded-none border border-emerald-500/30 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                    <CheckCircle2 className="size-3" /> {tWorkspace("feePaid")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
                    {tWorkspace("feeOnRelease")}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Subcolumn: Terms / Scope */}
        <div className="flex flex-col justify-between space-y-4">
          <div className="flex flex-1 flex-col space-y-1.5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-3.5 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center justify-between">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                {t("descriptionScope")}
              </span>
              <button
                type="button"
                onClick={onOpenFullAgreement}
                className="cursor-pointer font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#0069D3] hover:underline dark:text-[#388efa]"
              >
                {t("viewFullAgreement")}
              </button>
            </div>
            <p className="flex-1 line-clamp-8 whitespace-pre-wrap text-xs leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
              {contract.terms || t("defaultTerms")}
            </p>
          </div>
        </div>
      </div>

      <ClientProfileSheet
        userId={contract.clientId}
        open={clientProfileOpen}
        onOpenChange={setClientProfileOpen}
      />
    </div>
  );
}

