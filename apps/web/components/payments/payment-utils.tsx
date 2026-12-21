"use client";

import { useTranslations } from "next-intl";
import type { TransactionType } from "@shared/types";

function toIntlLocale(locale?: string): string {
  return locale === "vi" ? "vi-VN" : "en-US";
}

export function formatCurrency(
  amount: number | string,
  currency: string = "USD",
): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(Number(amount));
}

export function formatShortDate(
  date: string | Date | null | undefined,
  locale?: string,
): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(
  date: string | Date | null | undefined,
  locale?: string,
): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function usePaymentTypeLabel() {
  const t = useTranslations("payments");

  return (type: TransactionType["type"]): string => {
    switch (type) {
      case "ESCROW_DEPOSIT":
        return t("types.ESCROW_DEPOSIT");
      case "MILESTONE_PAYOUT":
        return t("types.MILESTONE_PAYOUT");
      case "PLATFORM_FEE":
        return t("types.PLATFORM_FEE");
      case "DISPUTE_FEE":
        return t("types.DISPUTE_FEE");
      case "REFUND":
        return t("types.REFUND");
      case "ARBITRATOR_PAYOUT":
        return t("types.ARBITRATOR_PAYOUT");
      default:
        return type;
    }
  };
}

export function TransactionStatusPill({
  status,
  type,
}: {
  status: TransactionType["status"];
  type: TransactionType["type"];
}) {
  const t = useTranslations("payments");

  if (type === "REFUND" && status === "SUCCEEDED") {
    return (
      <span className="inline-flex items-center rounded-none border border-rose-500/30 bg-rose-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-rose-700 dark:border-rose-400/30 dark:bg-rose-950/50 dark:text-rose-300">
        {t("statuses.REFUNDED")}
      </span>
    );
  }

  switch (status) {
    case "SUCCEEDED":
      return (
        <span className="inline-flex items-center rounded-none border border-emerald-500/30 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-950/50 dark:text-emerald-300">
          {t("statuses.PAID")}
        </span>
      );
    case "PENDING":
      return (
        <span className="inline-flex items-center rounded-none border border-amber-500/30 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300">
          {t("statuses.PENDING")}
        </span>
      );
    case "FAILED":
      return (
        <span className="inline-flex items-center rounded-none border border-red-500/30 bg-red-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-red-700 dark:border-red-400/30 dark:bg-red-950/50 dark:text-red-300">
          {t("statuses.FAILED")}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
          {status}
        </span>
      );
  }
}

