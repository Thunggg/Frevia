"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownLeft, ArrowUpRight, Clock, ShieldCheck, Wallet } from "lucide-react";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import type { TransactionType } from "@shared/types";
import { formatCurrency } from "./payment-utils";

type ChartRange = "6M" | "14D";

interface TimeBucket {
  key: string;
  label: string;
  primary: number;
  secondary: number;
  count: number;
}

interface BreakdownItem {
  id: string;
  label: string;
  amount: number;
  colorClass: string;
  strokeClass: string;
  filterType?: TransactionType["type"];
}

interface PaymentAnalyticsChartsProps {
  mode: "client" | "freelancer";
  cardSlot: ReactNode;
  transactions: TransactionType[];
  isLoading: boolean;
  totalEscrowDeposited: number;
  totalPayouts: number;
  totalPlatformFees: number;
  totalRefunded: number;
  selectedType: string;
  onSelectTypeFilter: (type: string) => void;
}

function toIntlLocale(locale: string): string {
  return locale === "vi" ? "vi-VN" : "en-US";
}

function formatCompactAmount(value: number): string {
  if (value === 0) return "$0";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}k`;
  return `$${Math.round(value)}`;
}

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Aggregates transactions into contiguous 6-month or 14-day buckets for bar visualization.
 */
function buildTimeBuckets(
  transactions: TransactionType[],
  range: ChartRange,
  mode: "client" | "freelancer",
  locale: string,
): TimeBucket[] {
  const now = new Date();
  const buckets: TimeBucket[] = [];
  const indexByKey = new Map<string, number>();
  const intlLocale = toIntlLocale(locale);

  if (range === "6M") {
    const monthFmt = new Intl.DateTimeFormat(intlLocale, {
      month: "short",
    });
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = toMonthKey(d);
      indexByKey.set(key, buckets.length);
      buckets.push({
        key,
        label: monthFmt.format(d),
        primary: 0,
        secondary: 0,
        count: 0,
      });
    }
  } else {
    const dayFmt = new Intl.DateTimeFormat(intlLocale, {
      month: "numeric",
      day: "numeric",
    });
    for (let offset = 13; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = toDayKey(d);
      indexByKey.set(key, buckets.length);
      buckets.push({
        key,
        label: dayFmt.format(d),
        primary: 0,
        secondary: 0,
        count: 0,
      });
    }
  }

  for (const tx of transactions) {
    if (tx.status !== "SUCCEEDED") continue;
    const txDate = new Date(tx.createdAt);
    if (Number.isNaN(txDate.getTime())) continue;
    const key = range === "6M" ? toMonthKey(txDate) : toDayKey(txDate);
    const bucketIdx = indexByKey.get(key);
    if (bucketIdx === undefined) continue;
    const bucket = buckets[bucketIdx];
    if (!bucket) continue;

    const amount = Number(tx.amount) || 0;
    if (mode === "client") {
      if (tx.type === "ESCROW_DEPOSIT") {
        bucket.primary += amount;
        bucket.count += 1;
      } else if (tx.type === "MILESTONE_PAYOUT") {
        bucket.secondary += amount;
        bucket.count += 1;
      }
    } else {
      if (tx.type === "MILESTONE_PAYOUT") {
        bucket.primary += amount;
        bucket.count += 1;
      } else if (tx.type === "PLATFORM_FEE") {
        bucket.secondary += amount;
        bucket.count += 1;
      }
    }
  }

  return buckets;
}

/**
 * Computes gridline ticks anchored cleanly at 0 and 4 intervals above max.
 */
function buildNiceTicks(maxVal: number): { ceiling: number; ticks: number[] } {
  if (maxVal <= 0) {
    return { ceiling: 100, ticks: [0, 25, 50, 75, 100] };
  }
  const roughStep = maxVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const fraction = roughStep / magnitude;
  const niceFraction =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  const step = niceFraction * magnitude;
  const ceiling = step * 4;
  return {
    ceiling,
    ticks: [0, step, step * 2, step * 3, ceiling],
  };
}

/**
 * Editorial skeleton matching `PaymentAnalyticsCharts` KPI strip + 2-column SVG charts.
 */
export function PaymentAnalyticsSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="grid grid-cols-1 gap-px border border-[#090a0c]/12 bg-[#090a0c]/12 dark:border-white/10 dark:bg-white/10 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="space-y-2.5 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]"
          >
            <Skeleton className="h-3.5 w-24 rounded-none" />
            <Skeleton className="h-7 w-28 rounded-none" />
            <Skeleton className="h-3 w-32 rounded-none" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-8 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-44 rounded-none" />
            <Skeleton className="h-7 w-28 rounded-none" />
          </div>
          <Skeleton className="h-52 w-full rounded-none" />
        </div>

        <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-4 dark:border-white/10 dark:bg-[#121416]">
          <Skeleton className="h-4 w-36 rounded-none" />
          <div className="flex items-center justify-center py-2">
            <Skeleton className="size-36 rounded-full" />
          </div>
          <div className="space-y-2.5">
            <Skeleton className="h-4 w-full rounded-none" />
            <Skeleton className="h-4 w-full rounded-none" />
            <Skeleton className="h-4 w-4/5 rounded-none" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive Architectural Editorial payment analytics suite shared by Client & Freelancer.
 */
export function PaymentAnalyticsCharts({
  mode,
  cardSlot,
  transactions,
  isLoading,
  totalEscrowDeposited,
  totalPayouts,
  totalPlatformFees,
  totalRefunded,
  selectedType,
  onSelectTypeFilter,
}: PaymentAnalyticsChartsProps) {
  const t = useTranslations("payments");
  const locale = useLocale();
  const isClient = mode === "client";

  const [range, setRange] = useState<ChartRange>("6M");
  const [hoveredBucketKey, setHoveredBucketKey] = useState<string | null>(null);
  const [hoveredSegmentId, setHoveredSegmentId] = useState<string | null>(null);

  const pendingTransactions = useMemo(
    () => transactions.filter((tx) => tx.status === "PENDING"),
    [transactions],
  );
  const pendingTotal = useMemo(
    () => pendingTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0),
    [pendingTransactions],
  );

  const activeEscrowBalance = Math.max(
    0,
    totalEscrowDeposited - totalPayouts - totalRefunded,
  );
  const grossEarnings = totalPayouts + totalPlatformFees;

  const clientReleasePercent =
    totalEscrowDeposited > 0
      ? Math.min(100, Math.round((totalPayouts / totalEscrowDeposited) * 100))
      : 0;
  const freelancerTakeHomePercent =
    grossEarnings > 0
      ? Math.min(100, Math.round((totalPayouts / grossEarnings) * 100))
      : 0;

  const buckets = useMemo(
    () => buildTimeBuckets(transactions, range, mode, locale),
    [transactions, range, mode, locale],
  );

  const maxBucketValue = useMemo(
    () =>
      buckets.reduce(
        (max, b) => Math.max(max, b.primary, b.secondary),
        0,
      ),
    [buckets],
  );

  const { ceiling, ticks } = useMemo(
    () => buildNiceTicks(maxBucketValue),
    [maxBucketValue],
  );

  const hasChartActivity = buckets.some(
    (b) => b.primary > 0 || b.secondary > 0,
  );

  const activeBucket = useMemo(() => {
    if (hoveredBucketKey) {
      return buckets.find((b) => b.key === hoveredBucketKey) ?? null;
    }
    for (let idx = buckets.length - 1; idx >= 0; idx -= 1) {
      const candidate = buckets[idx];
      if (candidate && (candidate.primary > 0 || candidate.secondary > 0)) {
        return candidate;
      }
    }
    return buckets[buckets.length - 1] ?? null;
  }, [buckets, hoveredBucketKey]);

  const breakdownItems = useMemo<BreakdownItem[]>(() => {
    if (isClient) {
      return [
        {
          id: "payouts",
          label: t("billing.escrowReleased"),
          amount: totalPayouts,
          colorClass: "bg-[#0069d3] dark:bg-[#388efa]",
          strokeClass: "stroke-[#0069d3] dark:stroke-[#388efa]",
          filterType: "MILESTONE_PAYOUT",
        },
        {
          id: "held",
          label: t("billing.unreleasedEscrow"),
          amount: activeEscrowBalance,
          colorClass: "bg-[#090a0c] dark:bg-[#f0f2f5]",
          strokeClass: "stroke-[#090a0c] dark:stroke-[#f0f2f5]",
          filterType: "ESCROW_DEPOSIT",
        },
        {
          id: "fees",
          label: t("types.PLATFORM_FEE"),
          amount: totalPlatformFees,
          colorClass: "bg-[#686c72] dark:bg-[#9a9fa5]",
          strokeClass: "stroke-[#686c72] dark:stroke-[#9a9fa5]",
          filterType: "PLATFORM_FEE",
        },
        {
          id: "refunds",
          label: t("types.REFUND"),
          amount: totalRefunded,
          colorClass: "bg-rose-600 dark:bg-rose-400",
          strokeClass: "stroke-rose-600 dark:stroke-rose-400",
          filterType: "REFUND",
        },
      ];
    }

    return [
      {
        id: "net",
        label: t("billing.netPayouts"),
        amount: totalPayouts,
        colorClass: "bg-[#0069d3] dark:bg-[#388efa]",
        strokeClass: "stroke-[#0069d3] dark:stroke-[#388efa]",
        filterType: "MILESTONE_PAYOUT",
      },
      {
        id: "fees",
        label: t("billing.freelancerPlatformFees"),
        amount: totalPlatformFees,
        colorClass: "bg-[#090a0c] dark:bg-[#f0f2f5]",
        strokeClass: "stroke-[#090a0c] dark:stroke-[#f0f2f5]",
        filterType: "PLATFORM_FEE",
      },
      {
        id: "pending",
        label: t("billing.pendingPayouts"),
        amount: pendingTotal,
        colorClass: "bg-amber-500 dark:bg-amber-400",
        strokeClass: "stroke-amber-500 dark:stroke-amber-400",
      },
    ];
  }, [
    isClient,
    t,
    totalPayouts,
    activeEscrowBalance,
    totalPlatformFees,
    totalRefunded,
    pendingTotal,
  ]);

  const breakdownTotal = useMemo(
    () => breakdownItems.reduce((sum, item) => sum + item.amount, 0),
    [breakdownItems],
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">{cardSlot}</div>
          <div className="grid grid-cols-2 gap-px border border-[#090a0c]/12 bg-[#090a0c]/12 lg:col-span-7 dark:border-white/10 dark:bg-white/10">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between gap-2 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]"
              >
                <Skeleton className="h-3.5 w-24 rounded-none" />
                <Skeleton className="h-7 w-28 rounded-none" />
                <Skeleton className="h-3 w-32 rounded-none" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-8 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-44 rounded-none" />
              <Skeleton className="h-7 w-28 rounded-none" />
            </div>
            <Skeleton className="h-52 w-full rounded-none" />
          </div>
          <div className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-4 dark:border-white/10 dark:bg-[#121416]">
            <Skeleton className="h-4 w-36 rounded-none" />
            <div className="flex items-center justify-center py-2">
              <Skeleton className="size-36 rounded-full" />
            </div>
            <div className="space-y-2.5">
              <Skeleton className="h-4 w-full rounded-none" />
              <Skeleton className="h-4 w-full rounded-none" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const primarySeriesLabel = isClient
    ? t("types.ESCROW_DEPOSIT")
    : t("billing.netPayouts");
  const secondarySeriesLabel = isClient
    ? t("types.MILESTONE_PAYOUT")
    : t("types.PLATFORM_FEE");

  // SVG bar chart geometry
  const chartWidth = 640;
  const chartHeight = 220;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 32;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const slotW = plotW / Math.max(1, buckets.length);
  const barW = Math.min(18, Math.max(6, slotW * 0.28));
  const barGap = range === "6M" ? 4 : 2;

  // SVG donut geometry
  const ringRadius = 50;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const donutCenterTotal = isClient
    ? totalEscrowDeposited
    : grossEarnings;

  const arcMeta = breakdownItems.reduce<{
    offset: number;
    items: Array<BreakdownItem & { dashLength: number; offset: number; percent: number }>;
  }>(
    (acc, item) => {
      const share = breakdownTotal > 0 ? item.amount / breakdownTotal : 0;
      const dashLength = share * ringCircumference;
      acc.items.push({
        ...item,
        dashLength,
        offset: acc.offset,
        percent: Math.round(share * 100),
      });
      acc.offset += dashLength;
      return acc;
    },
    { offset: 0, items: [] },
  ).items;

  return (
    <div className="space-y-5">
      {/* 1. Top Row: Payment Method / Connect Card + 2x2 Architectural KPI Grid */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">{cardSlot}</div>

        <div className="grid grid-cols-2 gap-px border border-[#090a0c]/12 bg-[#090a0c]/12 lg:col-span-7 dark:border-white/10 dark:bg-white/10">
        <div className="flex flex-col justify-between gap-2 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {isClient ? t("billing.totalFunded") : t("billing.grossEarnings")}
            </span>
            {isClient ? (
              <ArrowUpRight className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
            ) : (
              <Wallet className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
            )}
          </div>
          <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-[#090a0c] sm:text-2xl dark:text-[#f0f2f5]">
            {formatCurrency(donutCenterTotal)}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
            {t("billing.transactionsCount", { count: transactions.length })}
          </p>
        </div>

        <div className="flex flex-col justify-between gap-2 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {isClient ? t("billing.escrowReleased") : t("billing.netPayouts")}
            </span>
            <ArrowDownLeft className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-[#090a0c] sm:text-2xl dark:text-[#f0f2f5]">
            {formatCurrency(totalPayouts)}
          </p>
          <div className="flex items-center gap-2">
            <div className="h-1 flex-1 bg-[#090a0c]/10 dark:bg-white/10">
              <div
                className="h-full bg-[#0069d3] transition-all duration-300 dark:bg-[#388efa]"
                style={{
                  width: `${isClient ? clientReleasePercent : freelancerTakeHomePercent}%`,
                }}
              />
            </div>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#0069d3] dark:text-[#388efa]">
              {isClient ? clientReleasePercent : freelancerTakeHomePercent}%
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {isClient ? t("billing.activeEscrow") : t("billing.pendingPayouts")}
            </span>
            {isClient ? (
              <ShieldCheck className="size-3.5 text-[#090a0c] dark:text-[#f0f2f5]" />
            ) : (
              <Clock className="size-3.5 text-amber-600 dark:text-amber-400" />
            )}
          </div>
          <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-[#090a0c] sm:text-2xl dark:text-[#f0f2f5]">
            {formatCurrency(isClient ? activeEscrowBalance : pendingTotal)}
          </p>
          <p className="truncate font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
            {isClient
              ? t("billing.escrowBalanceHint")
              : t("billing.pendingCount", { count: pendingTransactions.length })}
          </p>
        </div>

        <div className="flex flex-col justify-between gap-2 bg-[#ffffff] p-4 sm:p-5 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {isClient
                ? t("billing.clientFeesAndRefunds")
                : t("billing.freelancerPlatformFees")}
            </span>
          </div>
          <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-[#090a0c] sm:text-2xl dark:text-[#f0f2f5]">
            {formatCurrency(totalPlatformFees)}
          </p>
          <p className="truncate font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
            {isClient
              ? t("billing.refundedAmount", {
                  amount: formatCurrency(totalRefunded),
                })
              : t("billing.deductedOnRelease")}
          </p>
        </div>
        </div>
      </div>

      {/* 2. Two-Column Charts Row */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Left: Cashflow / Earnings Bar Chart */}
        <section className="flex flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-8 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {isClient
                  ? t("billing.cashflowChartTitleClient")
                  : t("billing.cashflowChartTitleFreelancer")}
              </h2>
              {activeBucket && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
                  <span className="font-semibold uppercase text-[#090a0c] dark:text-[#f0f2f5]">
                    {activeBucket.label}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#0069d3] dark:text-[#388efa]">
                    <span className="size-2 bg-[#0069d3] dark:bg-[#388efa]" />
                    {primarySeriesLabel}:{" "}
                    <strong className="font-semibold">
                      {formatCurrency(activeBucket.primary)}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#4b5563] dark:text-[#c7ccd2]">
                    <span className="size-2 bg-[#090a0c] dark:bg-[#f0f2f5]" />
                    {secondarySeriesLabel}:{" "}
                    <strong className="font-semibold">
                      {formatCurrency(activeBucket.secondary)}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div className="inline-flex border border-[#090a0c]/15 bg-[#f4f5f7] p-0.5 dark:border-white/12 dark:bg-[#1a1d21]">
              {(["6M", "14D"] as const).map((option) => {
                const isActive = range === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setRange(option);
                      setHoveredBucketKey(null);
                    }}
                    className={`cursor-pointer px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                      isActive
                        ? "bg-[#090a0c] text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                        : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                    }`}
                  >
                    {option === "6M" ? t("billing.range6M") : t("billing.range14D")}
                  </button>
                );
              })}
            </div>
          </div>

          {!hasChartActivity ? (
            <div className="flex h-52 items-center justify-center border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-4 text-center dark:border-white/12 dark:bg-[#1a1d21]">
              <p className="font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("billing.chartEmpty")}
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="h-52 w-full min-w-[440px] select-none"
                role="img"
                aria-label={
                  isClient
                    ? t("billing.cashflowChartTitleClient")
                    : t("billing.cashflowChartTitleFreelancer")
                }
              >
                {/* Horizontal gridlines & Y-axis ticks */}
                {ticks.map((tickValue) => {
                  const ratio = ceiling > 0 ? tickValue / ceiling : 0;
                  const y = padTop + plotH - ratio * plotH;
                  return (
                    <g key={tickValue}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={chartWidth - padRight}
                        y2={y}
                        className="stroke-[#090a0c]/12 dark:stroke-white/10"
                        strokeDasharray={tickValue === 0 ? undefined : "2 3"}
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-[#686c72] font-mono text-[10px] dark:fill-[#9a9fa5]"
                      >
                        {formatCompactAmount(tickValue)}
                      </text>
                    </g>
                  );
                })}

                {/* Grouped sharp bars per bucket */}
                {buckets.map((bucket, idx) => {
                  const slotX = padLeft + idx * slotW;
                  const centerX = slotX + slotW / 2;
                  const primaryH =
                    ceiling > 0 ? Math.max(bucket.primary > 0 ? 3 : 0, (bucket.primary / ceiling) * plotH) : 0;
                  const secondaryH =
                    ceiling > 0 ? Math.max(bucket.secondary > 0 ? 3 : 0, (bucket.secondary / ceiling) * plotH) : 0;
                  const isHighlighted = activeBucket?.key === bucket.key;
                  const showLabel =
                    range === "6M" || idx % 2 === 0 || idx === buckets.length - 1;

                  return (
                    <g
                      key={bucket.key}
                      onMouseEnter={() => setHoveredBucketKey(bucket.key)}
                      onMouseLeave={() => setHoveredBucketKey(null)}
                      onFocus={() => setHoveredBucketKey(bucket.key)}
                      tabIndex={0}
                      className="cursor-pointer outline-none"
                    >
                      {isHighlighted && (
                        <rect
                          x={slotX + 2}
                          y={padTop}
                          width={Math.max(0, slotW - 4)}
                          height={plotH}
                          className="fill-[#0069d3]/[0.06] dark:fill-[#388efa]/[0.08]"
                        />
                      )}

                      {/* Primary Bar (Deposit / Net Payout) */}
                      <rect
                        x={centerX - barW - barGap / 2}
                        y={padTop + plotH - primaryH}
                        width={barW}
                        height={primaryH}
                        className={`transition-opacity duration-150 ${
                          hoveredBucketKey && !isHighlighted
                            ? "fill-[#0069d3]/45 dark:fill-[#388efa]/45"
                            : "fill-[#0069d3] dark:fill-[#388efa]"
                        }`}
                      />

                      {/* Secondary Bar (Released / Fee) */}
                      <rect
                        x={centerX + barGap / 2}
                        y={padTop + plotH - secondaryH}
                        width={barW}
                        height={secondaryH}
                        className={`transition-opacity duration-150 ${
                          hoveredBucketKey && !isHighlighted
                            ? "fill-[#090a0c]/35 dark:fill-[#f0f2f5]/35"
                            : "fill-[#090a0c] dark:fill-[#f0f2f5]"
                        }`}
                      />

                      {/* Period X-axis Label */}
                      {showLabel && (
                        <text
                          x={centerX}
                          y={chartHeight - 10}
                          textAnchor="middle"
                          className={`font-mono text-[10px] uppercase ${
                            isHighlighted
                              ? "fill-[#090a0c] font-semibold dark:fill-[#f0f2f5]"
                              : "fill-[#686c72] dark:fill-[#9a9fa5]"
                          }`}
                        >
                          {bucket.label}
                        </text>
                      )}

                      {/* Invisible full-slot hover target */}
                      <rect
                        x={slotX}
                        y={padTop}
                        width={slotW}
                        height={plotH + padBottom}
                        fill="transparent"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Chart Legend */}
          <div className="flex flex-wrap items-center gap-5 border-t border-[#090a0c]/10 pt-3 font-mono text-[11px] text-[#686c72] dark:border-white/10 dark:text-[#9a9fa5]">
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 bg-[#0069d3] dark:bg-[#388efa]" />
              <span>{primarySeriesLabel}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 bg-[#090a0c] dark:bg-[#f0f2f5]" />
              <span>{secondarySeriesLabel}</span>
            </span>
          </div>
        </section>

        {/* Right: Segmented Breakdown Donut & Filter Legend */}
        <section className="flex flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 lg:col-span-4 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
              {isClient
                ? t("billing.breakdownTitleClient")
                : t("billing.breakdownTitleFreelancer")}
            </h2>
            {selectedType !== "ALL" && (
              <button
                type="button"
                onClick={() => onSelectTypeFilter("ALL")}
                className="cursor-pointer font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#0069d3] hover:underline dark:text-[#388efa]"
              >
                {t("billing.clearTypeFilter")}
              </button>
            )}
          </div>

          <div className="flex flex-col items-center gap-4">
            <div className="relative flex size-36 items-center justify-center">
              <svg
                viewBox="0 0 140 140"
                className="size-36 -rotate-90"
                role="img"
                aria-label={
                  isClient
                    ? t("billing.breakdownTitleClient")
                    : t("billing.breakdownTitleFreelancer")
                }
              >
                <circle
                  cx={70}
                  cy={70}
                  r={ringRadius}
                  fill="none"
                  strokeWidth={16}
                  className="stroke-[#f4f5f7] dark:stroke-[#1a1d21]"
                />
                {arcMeta.map((seg) => {
                  if (seg.dashLength <= 0) return null;
                  const isDimmed =
                    hoveredSegmentId !== null && hoveredSegmentId !== seg.id;
                  return (
                    <circle
                      key={seg.id}
                      cx={70}
                      cy={70}
                      r={ringRadius}
                      fill="none"
                      strokeWidth={hoveredSegmentId === seg.id ? 20 : 16}
                      strokeDasharray={`${seg.dashLength} ${ringCircumference}`}
                      strokeDashoffset={-seg.offset}
                      className={`${seg.strokeClass} transition-all duration-200 ${
                        isDimmed ? "opacity-30" : "opacity-100"
                      }`}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-sm font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {formatCompactAmount(donutCenterTotal)}
                </span>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                  {isClient ? t("billing.totalFunded") : t("billing.grossEarnings")}
                </span>
              </div>
            </div>

            <div className="w-full divide-y divide-[#090a0c]/10 border-t border-[#090a0c]/10 dark:divide-white/10 dark:border-white/10">
              {arcMeta.map((item) => {
                const isSelected =
                  item.filterType && selectedType === item.filterType;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!item.filterType}
                    onMouseEnter={() => setHoveredSegmentId(item.id)}
                    onMouseLeave={() => setHoveredSegmentId(null)}
                    onClick={() => {
                      if (!item.filterType) return;
                      onSelectTypeFilter(
                        selectedType === item.filterType
                          ? "ALL"
                          : item.filterType,
                      );
                    }}
                    className={`flex w-full items-center justify-between gap-2 py-2.5 text-left text-xs transition-colors ${
                      item.filterType ? "cursor-pointer hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]" : "cursor-default"
                    } ${
                      isSelected
                        ? "bg-[#0069d3]/8 px-1.5 dark:bg-[#388efa]/15"
                        : "px-1"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`size-2.5 shrink-0 ${item.colorClass}`} />
                      <span className="truncate font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                        {item.label}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-[#686c72] dark:text-[#9a9fa5]">
                        {item.percent}%
                      </span>
                      <span className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                        {formatCurrency(item.amount)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
            {t("billing.clickToFilter")}
          </p>
        </section>
      </div>
    </div>
  );
}
