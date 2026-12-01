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
      <div className="rounded-xl border border-dashed border-border p-12 text-center text-xs text-muted-foreground">
        {t("noPermission")}
      </div>
    );
  }

  return (
    <div className="space-y-5 font-sans mx-auto pb-16">
      {/* ── Page Header: Breadcrumb + Title + Total & Refresh ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <nav className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link
              href={basePath}
              className="hover:text-[#0069D3] transition-colors"
            >
              {t("breadcrumbDashboard")}
            </Link>
            <span className="text-muted-foreground/40">/</span>
            <span className="text-foreground font-medium">
              {t("breadcrumbDisputes")}
            </span>
          </nav>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {t("breadcrumbDisputes")}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex h-8 items-center rounded-lg border border-border bg-muted/40 px-3 font-mono text-xs font-medium tabular-nums text-muted-foreground">
            {t("casesCount", { count: totalItems })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void refetch()}
            disabled={showListSkeleton}
            aria-label={t("refreshAria")}
            className="size-8 rounded-lg border-border cursor-pointer"
          >
            <RefreshCw
              className={`size-3.5 ${showListSkeleton ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {/* ── Control Bar: Filter Tabs & Search ── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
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
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors shrink-0 ${
                  isActive
                    ? "bg-muted text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                }`}
              >
                <span>{t(`tabs.${tabKey}`)}</span>
                {count > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      isActive
                        ? "bg-background text-foreground"
                        : "bg-muted/70 text-muted-foreground"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder={t("searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-[#0069D3] focus:outline-none focus:ring-1 focus:ring-[#0069D3]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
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
        <div className="rounded-xl border border-border bg-card py-14 px-6 text-center space-y-2.5">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full border border-border bg-muted/40 text-muted-foreground">
            <Scale className="size-4" />
          </div>
          <h3 className="text-sm font-semibold text-foreground">
            {searchQuery ? t("noMatchingCases") : t("emptyTitle")}
          </h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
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
                className="group rounded-xl border border-border bg-card p-5 space-y-3.5 transition-colors hover:border-foreground/25 cursor-pointer"
              >
                {/* Row 1: Case Identity Badges + Escrow Amount */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                      {caseCode}
                    </span>
                    <DisputeStatusBadge
                      status={item.status}
                      declinedAt={item.declinedAt}
                    />
                    <span className="inline-flex items-center rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {getTypeLabel(item.resolutionType)}
                    </span>
                    {contractSlug ? (
                      <Link
                        href={`${basePath}/contracts/${encodeURIComponent(
                          contractSlug,
                        )}/milestones`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-[#0069D3] hover:underline transition-colors"
                      >
                        <span>{contractCode}</span>
                        <ExternalLink className="size-3" />
                      </Link>
                    ) : null}
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <span className="block font-mono text-base font-bold tabular-nums text-foreground leading-tight">
                      {formatResolutionCurrency(item.milestone?.amount ?? 0)}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {t("escrowLabel")}
                    </span>
                  </div>
                </div>

                {/* Row 2: Milestone Title & Reason Summary */}
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-semibold text-foreground group-hover:text-[#0069D3] transition-colors line-clamp-1">
                    {item.milestone?.title ||
                      tDetail("milestoneFallback", {
                        id: item.milestoneId,
                      })}
                  </h2>
                  <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed max-w-3xl">
                    <strong className="font-medium text-foreground">
                      {translateStoredReason(item.reason)}
                    </strong>
                    {item.description ? ` — ${item.description}` : ""}
                  </p>
                </div>

                {/* Row 3: Clean Structured Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {tDetail("proposedSplit")}:{" "}
                      <strong className="font-medium text-foreground">
                        {t("clientLabel")}{" "}
                        {formatResolutionCurrency(
                          item.proposedClientAmount ?? 0,
                        )}
                      </strong>{" "}
                      ·{" "}
                      <strong className="font-medium text-foreground">
                        {t("freelancerLabel")}{" "}
                        {formatResolutionCurrency(
                          item.proposedFreelancerAmount ?? 0,
                        )}
                      </strong>
                    </span>

                    <span>
                      {t("openedByPrefix")}:{" "}
                      <span className="font-medium text-foreground">
                        {isOpener
                          ? t("you")
                          : item.openedBy?.email || t("counterparty")}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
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
                    className="h-8 rounded-lg border-border px-3 text-xs font-medium cursor-pointer shrink-0"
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
        <div className="flex items-center justify-between pt-4 border-t border-border/60 text-xs">
          <span className="text-muted-foreground">
            {t("pageOf", { page, totalPages })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || showListSkeleton}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 rounded-lg border-border px-3 text-xs cursor-pointer"
            >
              {t("previous")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || showListSkeleton}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 rounded-lg border-border px-3 text-xs cursor-pointer"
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
