"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  FileText,
} from "@/components/icons";
import { useQuery } from "@tanstack/react-query";

import {
  extractProposalData,
  proposalApiRequest,
} from "@/apiRequests/proposal";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Button } from "@repo/ui/components/shadcn/button";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/shadcn/tabs";
import type {
  MyProposalsResponseType,
  ProposalStatusType,
} from "@shared/types";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ProposalsListSkeleton } from "../../_components/freelancer-browse-skeletons";
import { JobPagination } from "../../_components/job-pagination";
import "@/app/components/home-landing.css";

const PROPOSAL_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
  "EXPIRED",
] as const satisfies readonly ProposalStatusType[];

const STATUS_TEXT_COLORS: Record<ProposalStatusType, string> = {
  HIRED: "text-[#059669] dark:text-[#34d399]",
  SUBMITTED: "text-[#0069d3] dark:text-[#388efa]",
  REJECTED: "text-[#e7000b] dark:text-[#f87171]",
  DRAFT: "text-muted-foreground",
  WITHDRAWN: "text-muted-foreground",
  EXPIRED: "text-muted-foreground",
};

export function MyProposalsContent({
  result,
  embedded = false,
  basePath,
  initialPage = 1,
  initialLimit = 10,
  initialStatus = null,
}: {
  result: MyProposalsResponseType | null;
  embedded?: boolean;
  basePath?: string;
  initialPage?: number;
  initialLimit?: number;
  initialStatus?: ProposalStatusType | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("proposals");
  const tStatus = useTranslations("proposalStatus");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const budget = (value: number | null) =>
    value === null ? t("noBid") : `$${format.number(value)}`;

  const date = (value: Date | string | null) =>
    value
      ? format.dateTime(new Date(value), {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : t("notSubmitted");

  const effectiveBasePath =
    basePath ?? (embedded ? "/freelancer/proposals" : "/proposals");
  const selectedStatus = searchParams.get(
    "status",
  ) as ProposalStatusType | null;
  const parsedPage = Number(searchParams.get("page"));
  const selectedPage =
    Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const selectedLimit = Number(searchParams.get("limit")) === 20 ? 20 : 10;

  const { can } = useActionPermission();
  const canViewMyProposals = can("GET", "/api/proposals/my");
  const canViewDetail = can("GET", "/api/proposals/:id");

  const matchesInitial =
    Boolean(result) &&
    selectedPage === initialPage &&
    selectedLimit === initialLimit &&
    (selectedStatus ?? null) === (initialStatus ?? null);

  const proposalsQuery = useQuery({
    queryKey: ["proposals", "my", selectedPage, selectedLimit, selectedStatus],
    enabled: canViewMyProposals,
    queryFn: () =>
      proposalApiRequest
        .getMyProposals({
          page: selectedPage,
          limit: selectedLimit,
          status: selectedStatus ?? undefined,
        })
        .then(extractProposalData),
    initialData: matchesInitial ? (result ?? undefined) : undefined,
  });

  const liveResult = proposalsQuery.data ?? (matchesInitial ? result : null);
  const data = liveResult?.data ?? [];
  const pagination = liveResult ?? {
    page: selectedPage,
    limit: selectedLimit,
    totalItems: 0,
    totalPages: 0,
  };
  const currentStatus = selectedStatus ?? "ALL";

  const navigateWithParams = (
    nextPage: number,
    nextStatus: string | null,
    nextLimit: number = selectedLimit,
  ) => {
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));
    if (nextLimit !== 10) params.set("limit", String(nextLimit));
    const query = params.toString();
    router.push(query ? `${effectiveBasePath}?${query}` : effectiveBasePath);
  };

  return (
    <div
      className={`frevia-landing flex flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)] ${
        embedded ? "min-h-0 flex-1" : "min-h-dvh"
      }`}
    >
      {!embedded && <Header role="FREELANCER" variant="landing" />}
      <main className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-8 lg:px-10">
          {/* Page Header */}
          <div className="border-b border-[var(--lp-ring)] pb-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="display-head text-2xl sm:text-3xl">
                  {t("title")}
                </h1>
                <p className="mt-1.5 text-xs text-[var(--lp-fg-sub)] sm:text-sm">
                  {t("subtitle")}
                </p>
              </div>
              {canViewMyProposals && (
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
                  {t("count", { count: pagination.totalItems })}
                </p>
              )}
            </div>
          </div>

          {/* Status Filter Tabs */}
          <div className="mt-6 flex items-center justify-between gap-3 overflow-x-auto border-b border-[var(--lp-ring)] pb-3 no-scrollbar">
            <Tabs
              value={currentStatus}
              onValueChange={(value) =>
                navigateWithParams(1, value === "ALL" ? null : value)
              }
            >
              <TabsList className="h-auto gap-1.5 rounded-none bg-transparent p-0 font-mono">
                <TabsTrigger
                  value="ALL"
                  className="cursor-pointer rounded-none border border-transparent px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-fg)] data-[state=active]:border-[var(--lp-ring)] data-[state=active]:bg-[var(--lp-surface)] data-[state=active]:font-semibold data-[state=active]:text-[var(--lp-fg)] data-[state=active]:shadow-none"
                >
                  {t("allStatuses")}
                </TabsTrigger>
                {PROPOSAL_STATUSES.map((value) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    className="cursor-pointer rounded-none border border-transparent px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-fg)] data-[state=active]:border-[var(--lp-ring)] data-[state=active]:bg-[var(--lp-surface)] data-[state=active]:font-semibold data-[state=active]:text-[var(--lp-fg)] data-[state=active]:shadow-none"
                  >
                    {tStatus(value)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Proposals List */}
          <div className="mt-6">
            {!canViewMyProposals ? (
              <div className="flex flex-col items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center font-sans">
                <FileText className="mb-3 size-8 text-[var(--lp-fg-muted)]" />
                <p className="text-sm font-semibold text-[var(--lp-fg)]">
                  {t("accessDenied")}
                </p>
              </div>
            ) : proposalsQuery.isLoading && !liveResult ? (
              <ProposalsListSkeleton />
            ) : proposalsQuery.isError ? (
              <div className="rounded-none border border-destructive/40 bg-destructive/5 px-5 py-4 font-mono text-xs text-destructive">
                {t("loadFailed")}
              </div>
            ) : data.length > 0 ? (
              <div className="space-y-3">
                {data.map((proposal) => (
                  <article
                    key={proposal.id}
                    className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 font-sans transition-colors hover:border-[var(--lp-accent)]"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--lp-fg-muted)]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.06em] ${STATUS_TEXT_COLORS[proposal.status]}`}
                          >
                            <span className="size-1.5 rounded-none bg-current" />
                            <span>{tStatus(proposal.status)}</span>
                          </span>
                          <span className="text-[var(--lp-ring)]">•</span>
                          <span className="tabular-nums">{date(proposal.submittedAt)}</span>
                          <span className="text-[var(--lp-ring)]">•</span>
                          <span>
                            {proposal.client.profile?.displayName ??
                              proposal.client.email}
                          </span>
                        </div>

                        {canViewDetail ? (
                          <Link
                            href={`${effectiveBasePath}/${proposal.id}`}
                            className="mt-2 block line-clamp-2 text-base font-semibold tracking-tight text-[var(--lp-fg)] transition-colors hover:text-[var(--lp-accent)] sm:text-lg"
                          >
                            {proposal.job.title}
                          </Link>
                        ) : (
                          <span className="mt-2 block line-clamp-2 text-base font-semibold tracking-tight text-[var(--lp-fg)] sm:text-lg">
                            {proposal.job.title}
                          </span>
                        )}

                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-[var(--lp-fg-muted)]">
                          <span>
                            {t("bidLabel")}{" "}
                            <strong className="font-semibold tabular-nums text-[var(--lp-fg)]">
                              {budget(proposal.bidAmount)}
                            </strong>
                          </span>
                          <span>
                            {t("deliveryLabel")}{" "}
                            <strong className="font-semibold tabular-nums text-[var(--lp-fg)]">
                              {proposal.deliveryDays
                                ? t("deliveryDays", {
                                    count: proposal.deliveryDays,
                                  })
                                : tCommon("notSet")}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {canViewDetail ? (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-9 shrink-0 cursor-pointer self-start rounded-none border-[var(--lp-ring)] bg-transparent px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-accent)]"
                        >
                          <Link href={`${effectiveBasePath}/${proposal.id}`}>
                            <span>{tCommon("view")}</span>
                            <ArrowRight className="ml-1.5 size-3.5" />
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
                <FileText className="mx-auto size-8 text-[var(--lp-fg-muted)]" />
                <h2 className="mt-4 text-base font-semibold tracking-tight text-[var(--lp-fg)]">
                  {t("empty")}
                </h2>
                <p className="mt-1.5 text-xs text-[var(--lp-fg-sub)] sm:text-sm">
                  {t("emptyHint")}
                </p>
                <Button
                  asChild
                  size="sm"
                  className="btn-primary-themed mt-5 h-9 rounded-none px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
                >
                  <Link href="/freelancer/find-work/best-matches">{t("findWork")}</Link>
                </Button>
              </div>
            )}

            {/* Pagination */}
            <JobPagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              totalResults={pagination.totalItems}
              pageSize={selectedLimit}
              onPageChange={(page) =>
                navigateWithParams(page, selectedStatus)
              }
              onPageSizeChange={(limit) =>
                navigateWithParams(1, selectedStatus, limit)
              }
              isLoading={proposalsQuery.isFetching}
            />
          </div>
        </div>
      </main>
      {!embedded && <Footer variant="landing" />}
    </div>
  );
}
