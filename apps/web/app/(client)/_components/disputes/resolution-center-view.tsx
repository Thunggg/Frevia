"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  Clock,
  ExternalLink,
  Eye,
  RefreshCw,
  Scale,
  Search,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import { disputeApiRequest } from "@/apiRequests/dispute";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useMe } from "@/hooks/use-auth";
import type { DisputeDetailType } from "@shared/types";
import { ResolutionDetailSheet } from "./resolution-detail-sheet";
import { DisputeCardSkeletonList } from "./resolution-skeleton";
import {
  DisputeStatusBadge,
  formatResolutionCurrency,
  useResolutionHelpers,
} from "./resolution-utils";

const STATUS_KEYS = [
  "ALL",
  "WAITING_RESPONSE",
  "UNDER_REVIEW",
  "DECISION_MADE",
  "FINALIZED",
  "CANCELLED",
] as const;

interface ResolutionCenterViewProps {
  basePath?: string;
}

export function ResolutionCenterView({
  basePath = "/client",
}: ResolutionCenterViewProps) {
  const t = useTranslations("resolutionCenter.listView");
  const tDetail = useTranslations("resolutionCenter.detailSheet");
  const { formatDate, getTypeLabel, translateStoredReason } =
    useResolutionHelpers();
  const { data: me } = useMe();
  const currentUserId = me?.id;

  const { can, isLoading: isPermissionLoading } = useActionPermission();
  const canViewDisputes = can("GET", "/api/disputes");

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedDispute, setSelectedDispute] =
    useState<DisputeDetailType | null>(null);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["my-disputes", statusFilter, page],
    queryFn: async () => {
      const res = await disputeApiRequest.getMyDisputes({
        page,
        limit: 15,
        ...(statusFilter !== "ALL" && { status: statusFilter }),
      });
      return res.data;
    },
    enabled: canViewDisputes,
  });

  const { data: allDisputesData } = useQuery({
    queryKey: ["my-disputes-counts"],
    queryFn: async () => {
      const res = await disputeApiRequest.getMyDisputes({ page: 1, limit: 100 });
      return res.data;
    },
    enabled: canViewDisputes,
  });

  const tabCounts = useMemo(() => {
    const allItems = allDisputesData?.data ?? [];
    return {
      ALL: allItems.length,
      WAITING_RESPONSE: allItems.filter(
        (d) => d.status === "WAITING_RESPONSE" || d.status === "OPEN",
      ).length,
      UNDER_REVIEW: allItems.filter(
        (d) =>
          d.status === "UNDER_REVIEW" || d.status === "REVIEW_REQUESTED",
      ).length,
      DECISION_MADE: allItems.filter((d) => d.status === "DECISION_MADE")
        .length,
      FINALIZED: allItems.filter((d) => d.status === "FINALIZED").length,
      CANCELLED: allItems.filter((d) => d.status === "CANCELLED").length,
    };
  }, [allDisputesData]);

  const totalPages = data?.pagination?.totalPages ?? 1;
  const totalItems = data?.pagination?.total ?? 0;

  const filteredDisputes = useMemo(() => {
    const rawDisputes = data?.data ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rawDisputes;

    return rawDisputes.filter((item) => {
      const caseCode = `RES-${String(item.id).padStart(4, "0")}`.toLowerCase();
      const milestoneTitle = (item.milestone?.title ?? "").toLowerCase();
      const reason = (item.reason ?? "").toLowerCase();
      const desc = (item.description ?? "").toLowerCase();
      const contractSlug = (item.milestone?.contract?.slug ?? "").toLowerCase();
      const contractId = String(item.milestone?.contractId ?? "");

      return (
        caseCode.includes(q) ||
        milestoneTitle.includes(q) ||
        reason.includes(q) ||
        desc.includes(q) ||
        contractSlug.includes(q) ||
        contractId.includes(q)
      );
    });
  }, [data, searchQuery]);

  const showListSkeleton = isPermissionLoading || isLoading || isFetching;

  if (!isPermissionLoading && !canViewDisputes) {
    return (
      <div className="rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] p-12 text-center text-xs text-[#686c72] dark:border-white/12 dark:bg-[#121416] dark:text-[#9a9fa5]">
        {t("noPermission")}
      </div>
    );
  }

  return (
    <div className="mx-auto space-y-5 pb-16 font-sans">
      {/* ── Page Header: Breadcrumb + Title + Total & Refresh ── */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#090a0c]/12 pb-5 dark:border-white/10 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <nav className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
            <Link
              href={basePath}
              className="transition-colors hover:text-[#0069d3] dark:hover:text-[#388efa]"
            >
              {t("breadcrumbDashboard")}
            </Link>
            <span className="text-[#686c72]/40 dark:text-[#9a9fa5]/40">/</span>
            <span className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("breadcrumbDisputes")}
            </span>
          </nav>

          <h1 className="text-2xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5] sm:text-3xl">
            {t("breadcrumbDisputes")}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex h-8 items-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3 font-mono text-xs font-medium tabular-nums text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
            {t("casesCount", { count: totalItems })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void refetch()}
            disabled={showListSkeleton}
            aria-label={t("refreshAria")}
            className="size-8 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent hover:border-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa]"
          >
            <RefreshCw
              className={`size-3.5 ${showListSkeleton ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {/* ── Control Bar: Filter Tabs & Search ── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto border border-[#090a0c]/12 bg-[#f4f5f7] p-1 dark:border-white/10 dark:bg-[#121416]">
          {STATUS_KEYS.map((tabKey) => {
            const isActive = statusFilter === tabKey;
            const count = tabCounts[tabKey] ?? 0;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  if (tabKey === statusFilter) return;
                  setStatusFilter(tabKey);
                  setPage(1);
                }}
                className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none border px-3 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                  isActive
                    ? "border-[#090a0c]/15 bg-[#ffffff] font-semibold text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                    : "border-transparent font-medium text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                }`}
              >
                <span>{t(`tabs.${tabKey}`)}</span>
                {count > 0 && (
                  <span
                    className={`font-mono text-[10px] font-semibold tabular-nums ${
                      isActive
                        ? "text-[#0069d3] dark:text-[#388efa]"
                        : "text-[#686c72] dark:text-[#9a9fa5]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full shrink-0 lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#686c72] dark:text-[#9a9fa5]" />
          <input
            type="text"
            placeholder={t("searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-full rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] pr-8 pl-9 text-xs text-[#090a0c] placeholder:text-[#686c72] focus:border-[#0069d3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5] dark:focus:border-[#388efa]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-none p-0.5 text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* ── Disputes Card List / Filter Skeleton / Empty State ── */}
      {showListSkeleton ? (
        <DisputeCardSkeletonList count={4} />
      ) : filteredDisputes.length === 0 ? (
        <div className="space-y-2.5 rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-14 text-center dark:border-white/12 dark:bg-[#121416]">
          <div className="mx-auto flex size-10 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#ffffff] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
            <Scale className="size-4" />
          </div>
          <h3 className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
            {searchQuery ? t("noMatchingCases") : t("emptyTitle")}
          </h3>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
            {searchQuery ? t("noMatchingCases") : t("emptyDescription")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDisputes.map((item) => {
            const caseCode = `#RES-${String(item.id).padStart(4, "0")}`;
            const contractSlug =
              item.milestone?.contract?.slug ||
              (item.milestone?.contractId
                ? String(item.milestone.contractId)
                : null);
            const contractCode = contractSlug
              ? contractSlug.startsWith("CTR-") ||
                contractSlug.startsWith("CON-")
                ? `#${contractSlug}`
                : `#CON-${contractSlug}`
              : null;
            const isOpener = Boolean(
              currentUserId && item.openedById === currentUserId,
            );

            return (
              <div
                key={item.id}
                onClick={() => setSelectedDispute(item)}
                className="group cursor-pointer space-y-3.5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 transition-colors hover:border-[#0069d3] dark:border-white/10 dark:bg-[#121416] dark:hover:border-[#388efa]"
              >
                {/* Row 1: Case Identity Badges + Escrow Amount */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-xs font-semibold text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
                      {caseCode}
                    </span>
                    <DisputeStatusBadge
                      status={item.status}
                      declinedAt={item.declinedAt}
                    />
                    <span className="inline-flex items-center rounded-none border border-[#090a0c]/12 px-2 py-0.5 font-mono text-[11px] font-medium text-[#686c72] dark:border-white/10 dark:text-[#9a9fa5]">
                      {getTypeLabel(item.resolutionType)}
                    </span>
                    {contractSlug ? (
                      <Link
                        href={`${basePath}/contracts/${encodeURIComponent(
                          contractSlug,
                        )}/milestones`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[#686c72] transition-colors hover:text-[#0069d3] hover:underline dark:text-[#9a9fa5] dark:hover:text-[#388efa]"
                      >
                        <span>{contractCode}</span>
                        <ExternalLink className="size-3" />
                      </Link>
                    ) : null}
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <span className="block font-mono text-base font-bold leading-tight tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                      {formatResolutionCurrency(item.milestone?.amount ?? 0)}
                    </span>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                      {t("escrowLabel")}
                    </span>
                  </div>
                </div>

                {/* Row 2: Milestone Title & Reason Summary */}
                <div className="space-y-1">
                  <h2 className="line-clamp-1 text-sm font-semibold text-[#090a0c] transition-colors group-hover:text-[#0069d3] dark:text-[#f0f2f5] dark:group-hover:text-[#388efa] sm:text-base">
                    {item.milestone?.title ||
                      tDetail("milestoneFallback", {
                        id: item.milestoneId,
                      })}
                  </h2>
                  <p className="line-clamp-2 max-w-3xl text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5] sm:text-sm">
                    <strong className="font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                      {translateStoredReason(item.reason)}
                    </strong>
                    {item.description ? ` — ${item.description}` : ""}
                  </p>
                </div>

                {/* Row 3: Clean Structured Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    <span className="tabular-nums">
                      {tDetail("proposedSplit")}:{" "}
                      <strong className="font-mono font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                        {t("clientLabel")}{" "}
                        {formatResolutionCurrency(
                          item.proposedClientAmount ?? 0,
                        )}
                      </strong>{" "}
                      ·{" "}
                      <strong className="font-mono font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                        {t("freelancerLabel")}{" "}
                        {formatResolutionCurrency(
                          item.proposedFreelancerAmount ?? 0,
                        )}
                      </strong>
                    </span>

                    <span>
                      {t("openedByPrefix")}:{" "}
                      <span className="font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                        {isOpener
                          ? t("you")
                          : item.openedBy?.email || t("counterparty")}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                      <Clock className="size-3 shrink-0" />
                      <span>{formatDate(item.createdAt)}</span>
                    </span>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDispute(item);
                    }}
                    className="h-8 shrink-0 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                  >
                    <Eye className="mr-1.5 size-3.5" />
                    <span>{t("viewDetail")}</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-4 font-mono text-xs dark:border-white/10">
          <span className="tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
            {t("pageOf", { page, totalPages })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || showListSkeleton}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {t("previous")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || showListSkeleton}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {t("next")}
            </Button>
          </div>
        </div>
      )}

      {/* ── Dispute Detail Slide-over Sheet ── */}
      <ResolutionDetailSheet
        open={Boolean(selectedDispute)}
        onOpenChange={(open) => {
          if (!open) setSelectedDispute(null);
        }}
        disputeId={selectedDispute?.id ?? null}
        initialDispute={selectedDispute}
        contractId={selectedDispute?.milestone?.contractId}
      />
    </div>
  );
}
