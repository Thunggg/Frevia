"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  Eye,
  History,
  Percent,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { useActionPermission } from "@/hooks/use-action-permission";
import { paymentApiRequest } from "@/apiRequests/payment";
import type {
  GetTransactionListQueryType,
  TransactionType,
} from "@shared/types";
import { PaymentDetailSheet } from "./payment-detail-sheet";
import { PaymentMethodCard } from "./payment-method-card";
import { TransactionTableSkeletonRows } from "./payments-skeleton";
import {
  formatCurrency,
  formatShortDate,
  TransactionStatusPill,
  usePaymentTypeLabel,
} from "./payment-utils";
import { StripeConnectCard } from "./stripe-connect-card";

interface BillingPaymentsViewProps {
  mode: "client" | "freelancer";
}

/**
 * Unified minimalist Billing & Payments view styled cleanly for Client and Freelancer roles.
 */
export function BillingPaymentsView({ mode }: BillingPaymentsViewProps) {
  const t = useTranslations("payments");
  const locale = useLocale();
  const getTransactionTypeLabel = usePaymentTypeLabel();
  const isClient = mode === "client";
  const basePath = isClient ? "/client" : "/freelancer";
  const returnPath = `${basePath}/payments`;

  const { can } = useActionPermission();
  const canGetTransactions = can("GET", "/api/payments/transactions");

  const [page, setPage] = useState(1);
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [contractIdFilter, setContractIdFilter] = useState<string>("");
  const [debouncedContractIdFilter, setDebouncedContractIdFilter] =
    useState<string>("");
  const [selectedTransaction, setSelectedTransaction] =
    useState<TransactionType | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedContractIdFilter(contractIdFilter);
    }, 350);
    return () => clearTimeout(timer);
  }, [contractIdFilter]);

  const isDebouncingContractId =
    contractIdFilter !== debouncedContractIdFilter;

  const parsedContractId = debouncedContractIdFilter.trim()
    ? Number(debouncedContractIdFilter.trim())
    : undefined;

  const { data: summaryLedger, isLoading: isSummaryLoading } = useQuery({
    queryKey: ["transactions-summary", mode],
    queryFn: async () => {
      const res = await paymentApiRequest.getTransactions({
        page: 1,
        limit: 50,
      });
      return res.data;
    },
    enabled: canGetTransactions,
  });

  const {
    data: transactionsData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: [
      isClient ? "client-transactions" : "freelancer-transactions",
      page,
      selectedType,
      selectedStatus,
      parsedContractId,
    ],
    queryFn: async () => {
      const query: Partial<GetTransactionListQueryType> = {
        page,
        limit: 10,
        ...(selectedType !== "ALL" && {
          type: selectedType as TransactionType["type"],
        }),
        ...(selectedStatus !== "ALL" && {
          status: selectedStatus as TransactionType["status"],
        }),
        ...(parsedContractId &&
          !Number.isNaN(parsedContractId) && {
          contractId: parsedContractId,
        }),
      };
      const res = await paymentApiRequest.getTransactions(query);
      return res.data;
    },
    enabled: canGetTransactions,
  });

  const showTableSkeleton = isLoading || isFetching || isDebouncingContractId;

  const transactions = transactionsData?.data ?? [];
  const totalPages = transactionsData?.totalPages ?? 1;
  const totalItems = transactionsData?.totalItems ?? 0;

  const summaryRows = summaryLedger?.data ?? transactions;
  const totalEscrowDeposited = summaryRows
    .filter((t) => t.type === "ESCROW_DEPOSIT" && t.status === "SUCCEEDED")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalPayouts = summaryRows
    .filter((t) => t.type === "MILESTONE_PAYOUT" && t.status === "SUCCEEDED")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalPlatformFees = summaryRows
    .filter((t) => t.type === "PLATFORM_FEE" && t.status === "SUCCEEDED")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalRefunded = summaryRows
    .filter((t) => t.type === "REFUND" && t.status === "SUCCEEDED")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const clientReleasePercent =
    totalEscrowDeposited > 0
      ? Math.min(100, Math.round((totalPayouts / totalEscrowDeposited) * 100))
      : 0;
  const clientFeeRatioPercent =
    totalEscrowDeposited > 0
      ? Math.min(
        100,
        Math.max(
          totalPlatformFees > 0 ? 8 : 0,
          Math.round((totalPlatformFees / totalEscrowDeposited) * 100),
        ),
      )
      : 0;

  const grossEarnings = totalPayouts + totalPlatformFees;
  const freelancerNetPercent =
    grossEarnings > 0
      ? Math.min(100, Math.round((totalPayouts / grossEarnings) * 100))
      : 0;
  const freelancerFeePercent =
    grossEarnings > 0
      ? Math.min(
        100,
        Math.max(
          totalPlatformFees > 0 ? 5 : 0,
          Math.round((totalPlatformFees / grossEarnings) * 100),
        ),
      )
      : 0;

  return (
    <div className="space-y-5 font-sans">
      {/* Top Row: Virtual Payment Card / Connect Stripe + Usage Summary */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          {isClient ? (
            <PaymentMethodCard />
          ) : (
            <StripeConnectCard returnPath={returnPath} />
          )}
        </div>

        {/* Overview / Usage Card */}
        <div className="lg:col-span-7">
          <div className="flex h-full flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
              {isClient
                ? t("billing.clientUsageTitle")
                : t("billing.freelancerUsageTitle")}
            </h3>

            <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#ffffff] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                    {isClient ? (
                      <ShieldCheck className="size-4" />
                    ) : (
                      <Wallet className="size-4" />
                    )}
                  </div>
                  <span className="text-[13px] font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                    {isClient
                      ? t("billing.escrowReleased")
                      : t("billing.netPayouts")}
                  </span>
                </div>

                <div className="space-y-2">
                  {isSummaryLoading ? (
                    <>
                      <div className="flex items-baseline justify-between gap-2">
                        <Skeleton className="h-3.5 w-24 rounded-none" />
                        <Skeleton className="h-3.5 w-24 rounded-none" />
                      </div>
                      <Skeleton className="h-1.5 w-full rounded-none" />
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="text-[#686c72] dark:text-[#9a9fa5]">
                          {isClient
                            ? t("billing.releasedOfFunded")
                            : t("billing.percentReleased")}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                          {isClient
                            ? `${formatCurrency(totalPayouts)} / ${formatCurrency(totalEscrowDeposited)}`
                            : `${formatCurrency(totalPayouts)} / ${formatCurrency(grossEarnings)}`}
                        </span>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-none bg-[#090a0c]/10 dark:bg-white/10">
                        <div
                          className="h-full rounded-none bg-[#0069d3] transition-all duration-300 dark:bg-[#388efa]"
                          style={{
                            width: `${isClient ? clientReleasePercent : freelancerNetPercent}%`,
                          }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#ffffff] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                    <Percent className="size-4" />
                  </div>
                  <span className="text-[13px] font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                    {isClient
                      ? t("billing.clientFeesAndRefunds")
                      : t("billing.freelancerPlatformFees")}
                  </span>
                </div>

                <div className="space-y-2">
                  {isSummaryLoading ? (
                    <>
                      <div className="flex items-baseline justify-between gap-2">
                        <Skeleton className="h-3.5 w-28 rounded-none" />
                        <Skeleton className="h-3.5 w-16 rounded-none" />
                      </div>
                      <Skeleton className="h-1.5 w-full rounded-none" />
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="text-[#686c72] dark:text-[#9a9fa5]">
                          {isClient
                            ? t("billing.refundedAmount", {
                                amount: formatCurrency(totalRefunded),
                              })
                            : t("billing.deductedOnRelease")}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                          {formatCurrency(totalPlatformFees)}
                        </span>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-none bg-[#090a0c]/10 dark:bg-white/10">
                        <div
                          className="h-full rounded-none bg-[#090a0c] transition-all duration-300 dark:bg-[#fafafa]"
                          style={{
                            width: `${isClient ? clientFeeRatioPercent : freelancerFeePercent}%`,
                          }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Invoice & Payment History Table */}
      {canGetTransactions && (
        <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {isClient
                  ? t("billing.clientHistoryTitle")
                  : t("billing.freelancerHistoryTitle")}
              </h2>
              <span className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {totalItems}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t("billing.filterByTypeAria")}
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value);
                  setPage(1);
                }}
                className="h-8 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 font-mono text-xs text-[#090a0c] focus-visible:border-[#0069d3] focus-visible:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
              >
                <option value="ALL">{t("billing.allTypes")}</option>
                <option value="ESCROW_DEPOSIT">
                  {t("types.ESCROW_DEPOSIT")}
                </option>
                <option value="MILESTONE_PAYOUT">
                  {t("types.PAYOUT_SHORT")}
                </option>
                <option value="PLATFORM_FEE">{t("types.PLATFORM_FEE")}</option>
                <option value="REFUND">{t("types.REFUND")}</option>
              </select>

              <select
                aria-label={t("billing.filterByStatusAria")}
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setPage(1);
                }}
                className="h-8 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 font-mono text-xs text-[#090a0c] focus-visible:border-[#0069d3] focus-visible:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
              >
                <option value="ALL">{t("billing.allStatus")}</option>
                <option value="SUCCEEDED">{t("statuses.PAID")}</option>
                <option value="PENDING">{t("statuses.PENDING")}</option>
                <option value="FAILED">{t("statuses.FAILED")}</option>
              </select>

              <div className="relative">
                <Search className="absolute top-2 left-2.5 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                <input
                  type="text"
                  placeholder={t("billing.contractFilterPlaceholder")}
                  value={contractIdFilter}
                  onChange={(e) => {
                    setContractIdFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 w-24 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] pr-2.5 pl-7 font-mono text-xs text-[#090a0c] placeholder:text-[#686c72] focus-visible:border-[#0069d3] focus-visible:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]"
                />
              </div>

              <button
                type="button"
                onClick={() => void refetch()}
                disabled={showTableSkeleton}
                aria-label={t("billing.refreshHistoryAria")}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] text-[#686c72] transition-colors hover:border-[#0069d3] hover:text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#9a9fa5] dark:hover:border-[#388efa] dark:hover:text-[#f0f2f5]"
              >
                <RefreshCw
                  className={`size-3.5 ${showTableSkeleton ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[11px] uppercase tracking-[0.06em] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                  <th className="px-3 py-2.5 font-medium">
                    {t("billing.colTransaction")}
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    {t("billing.colDescription")}
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    {t("billing.colDate")}
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    {t("billing.colAmount")}
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    {t("billing.colStatus")}
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    {t("billing.colDetail")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#090a0c]/10 dark:divide-white/10">
                {showTableSkeleton ? (
                  <TransactionTableSkeletonRows rows={5} />
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center justify-center space-y-1.5">
                        <div className="mb-1 flex size-9 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                          <History className="size-4" />
                        </div>
                        <p className="text-sm font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                          {t("billing.emptyTitle")}
                        </p>
                        <p className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                          {selectedType !== "ALL" ||
                            selectedStatus !== "ALL" ||
                            contractIdFilter
                            ? t("billing.emptyFiltered")
                            : isClient
                              ? t("billing.emptyClient")
                              : t("billing.emptyFreelancer")}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const txCode = `TX-${String(tx.id).padStart(4, "0")}`;

                    return (
                      <tr
                        key={tx.id}
                        onClick={() => setSelectedTransaction(tx)}
                        className="cursor-pointer transition-colors hover:bg-[#f4f5f7]/60 dark:hover:bg-[#1a1d21]/60"
                      >
                        <td className="px-3 py-3.5 font-mono whitespace-nowrap tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                          {txCode}
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                            {getTransactionTypeLabel(tx.type)}
                          </p>
                          {tx.contractId && (
                            <p className="mt-0.5 max-w-[260px] truncate font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                              {t("detail.contractNumber", {
                                id: tx.contractId,
                              })}
                              {tx.contract?.job?.title
                                ? ` · ${tx.contract.job.title}`
                                : ""}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3.5 font-mono whitespace-nowrap tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                          {formatShortDate(tx.createdAt, locale)}
                        </td>
                        <td className="px-3 py-3.5 font-mono font-semibold whitespace-nowrap tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                          {formatCurrency(tx.amount, tx.currency)}
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <TransactionStatusPill
                            status={tx.status}
                            type={tx.type}
                          />
                        </td>
                        <td className="px-3 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTransaction(tx);
                            }}
                            aria-label={t("billing.viewDetailAria", {
                              code: txCode,
                            })}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-none border border-transparent px-2 py-1 font-mono text-[11px] uppercase tracking-[0.04em] text-[#686c72] transition-colors hover:border-[#090a0c]/15 hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:border-white/12 dark:hover:bg-[#1a1d21] dark:hover:text-[#f0f2f5]"
                          >
                            <Eye className="size-3.5" />
                            <span>{t("billing.view")}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-3 font-mono text-xs dark:border-white/10">
              <span className="tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                {t("billing.pageOf", { page, totalPages })}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || showTableSkeleton}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                >
                  {t("billing.previous")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || showTableSkeleton}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                >
                  {t("billing.next")}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Read-only Transaction Detail Sheet */}
      <PaymentDetailSheet
        transaction={selectedTransaction}
        open={Boolean(selectedTransaction)}
        onOpenChange={(open) => {
          if (!open) setSelectedTransaction(null);
        }}
      />
    </div>
  );
}
