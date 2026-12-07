"use client";

import { Copy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { Button } from "@repo/ui/components/shadcn/button";
import { toastSuccess } from "@repo/ui/components/shadcn/toast";
import type { TransactionType } from "@shared/types";
import {
  formatCurrency,
  formatDateTime,
  TransactionStatusPill,
  usePaymentTypeLabel,
} from "./payment-utils";

interface PaymentDetailSheetProps {
  transaction: TransactionType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface EssentialMetadataItem {
  key: string;
  label: string;
  value: string;
}

const CURRENCY_KEYS = new Set([
  "milestonesAmount",
  "platformFeeAmount",
  "contractTotal",
  "grossAmount",
  "netAmount",
  "feeAmount",
  "refundAmount",
]);

const ESSENTIAL_METADATA_KEYS = [
  "milestonesAmount",
  "platformFeeAmount",
  "grossAmount",
  "netAmount",
  "feeAmount",
  "refundAmount",
  "milestoneCount",
  "reason",
  "note",
] as const;

/**
 * Clean read-only sheet displaying only essential transaction information without page navigation.
 */
export function PaymentDetailSheet({
  transaction,
  open,
  onOpenChange,
}: PaymentDetailSheetProps) {
  const t = useTranslations("payments.detail");
  const locale = useLocale();
  const getTransactionTypeLabel = usePaymentTypeLabel();

  if (!transaction) return null;

  const txCode = `TX-${String(transaction.id).padStart(4, "0")}`;
  const stripeRef =
    transaction.stripePaymentIntentId ||
    transaction.stripeTransferId ||
    transaction.stripeRefundId ||
    null;

  const breakdownItems: EssentialMetadataItem[] = [];
  if (isPlainRecord(transaction.metadata)) {
    for (const key of ESSENTIAL_METADATA_KEYS) {
      const rawValue = transaction.metadata[key];
      if (rawValue === null || rawValue === undefined || rawValue === "") {
        continue;
      }

      let formatted: string;
      if (CURRENCY_KEYS.has(key) && typeof rawValue === "number") {
        formatted = formatCurrency(rawValue, transaction.currency);
      } else if (typeof rawValue === "string" || typeof rawValue === "number") {
        formatted = String(rawValue);
      } else {
        continue;
      }

      breakdownItems.push({
        key,
        label: t(`metadata.${key}`),
        value: formatted,
      });
    }
  }

  const getShortDescription = (tx: TransactionType): string => {
    switch (tx.type) {
      case "ESCROW_DEPOSIT":
        return tx.status === "PENDING"
          ? t("descriptions.escrowPending")
          : t("descriptions.escrowHeld");
      case "MILESTONE_PAYOUT":
        return t("descriptions.milestonePayout");
      case "PLATFORM_FEE":
        return t("descriptions.platformFee");
      case "REFUND":
        return t("descriptions.refund");
      case "DISPUTE_FEE":
        return t("descriptions.disputeFee");
      default:
        return t("descriptions.default");
    }
  };

  const handleCopyRef = (value: string) => {
    void navigator.clipboard.writeText(value);
    toastSuccess({ message: t("refCopied") });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="z-50 flex w-full flex-col justify-between overflow-y-auto rounded-none border-l border-[#090a0c]/12 bg-[#ffffff] p-6 font-sans dark:border-white/10 dark:bg-[#090a0c] sm:max-w-md"
      >
        <div className="space-y-6">
          {/* Header */}
          <SheetHeader className="space-y-1 border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center justify-between gap-2 pr-6">
              <div>
                <SheetTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("title")}
                </SheetTitle>
                <SheetDescription className="mt-0.5 font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {txCode}
                </SheetDescription>
              </div>
              <TransactionStatusPill
                status={transaction.status}
                type={transaction.type}
              />
            </div>
          </SheetHeader>

          {/* Amount Block */}
          <div className="space-y-1.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
              <span>{getTransactionTypeLabel(transaction.type)}</span>
              <span className="uppercase tracking-wider">
                {transaction.currency}
              </span>
            </div>
            <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
              {formatCurrency(transaction.amount, transaction.currency)}
            </p>
            <p className="pt-0.5 text-xs leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
              {getShortDescription(transaction)}
            </p>
          </div>

          {/* Essential Information List (Read-only, no page links) */}
          <div className="divide-y divide-[#090a0c]/10 text-xs dark:divide-white/10">
            <div className="flex items-center justify-between gap-4 py-3">
              <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">{t("date")}</span>
              <span className="text-right font-mono tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                {formatDateTime(transaction.createdAt, locale)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">{t("type")}</span>
              <span className="text-right font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                {getTransactionTypeLabel(transaction.type)}
              </span>
            </div>

            {transaction.contractId && (
              <div className="flex items-start justify-between gap-4 py-3">
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("contract")}
                </span>
                <span className="text-right text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("contractNumber", { id: transaction.contractId })}
                  {transaction.contract?.job?.title
                    ? ` — ${transaction.contract.job.title}`
                    : ""}
                </span>
              </div>
            )}

            {transaction.milestoneId && (
              <div className="flex items-center justify-between gap-4 py-3">
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("milestone")}
                </span>
                <span className="text-right font-mono tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  MLS-{String(transaction.milestoneId).padStart(4, "0")}
                </span>
              </div>
            )}

            {transaction.disputeId && (
              <div className="flex items-center justify-between gap-4 py-3">
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("dispute")}
                </span>
                <span className="text-right font-mono tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("disputeNumber", { id: transaction.disputeId })}
                </span>
              </div>
            )}

            {breakdownItems.map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between gap-4 py-3"
              >
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">
                  {item.label}
                </span>
                <span className="text-right font-mono tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {item.value}
                </span>
              </div>
            ))}

            {stripeRef && (
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("referenceId")}
                </span>
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="max-w-[190px] truncate font-mono text-[#090a0c] dark:text-[#f0f2f5]">
                    {stripeRef}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyRef(stripeRef)}
                    aria-label={t("copyRefAria")}
                    className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-none text-[#686c72] transition-colors hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21] dark:hover:text-[#f0f2f5]"
                  >
                    <Copy className="size-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <SheetFooter className="mt-6 flex-row justify-end border-t border-[#090a0c]/12 p-0 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 px-4 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
          >
            {t("close")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
