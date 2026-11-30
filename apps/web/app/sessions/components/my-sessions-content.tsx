"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  MonitorSmartphone,
  Search,
  X,
} from "@/components/icons";

import { Footer } from "@/components/footer";
import type { HeaderProps } from "@/components/header";
import { Header } from "@/components/header";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useSessions } from "@/hooks/use-session";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@repo/ui/components/shadcn/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/shadcn/table";

import { RevokeSessionDialog } from "./revoke-session-dialog";
import {
  SessionDetailDialog,
  ViewSessionButton,
} from "./session-detail-dialog";
import { SessionsTableSkeleton } from "./sessions-skeleton";

const PAGE_SIZE = 10;

type SortBy = "id" | "createdAt" | "expiresAt";
type SortOrder = "asc" | "desc";

function getPageNumbers(
  currentPage: number,
  totalPages: number,
): (number | "...")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | "...")[] = [1];

  if (currentPage > 3) {
    pages.push("...");
  }

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (currentPage < totalPages - 2) {
    pages.push("...");
  }

  if (totalPages > 1) {
    pages.push(totalPages);
  }

  return pages;
}

function isExpired(expiresAt: Date | string) {
  return new Date(expiresAt).getTime() < Date.now();
}

type MySessionsContentProps = {
  role?: HeaderProps["role"];
  embedded?: boolean;
};

export function MySessionsContent({
  role,
  embedded = false,
}: MySessionsContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("sessions");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { can, isLoading: isPermissionLoading } = useActionPermission();

  const canViewSessions = can("GET", "/api/sessions");
  const canViewSessionDetail = can("GET", "/api/sessions/:id");
  const canRevokeSession = can("DELETE", "/api/sessions/:id");

  const formatDate = (value: Date | string) =>
    format.dateTime(new Date(value), {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const searchParam = searchParams.get("search") ?? "";
  const sortByParam = searchParams.get("sortBy");
  const orderParam = searchParams.get("order");

  const sortBy: SortBy =
    sortByParam === "id" ||
    sortByParam === "createdAt" ||
    sortByParam === "expiresAt"
      ? sortByParam
      : "createdAt";
  const order: SortOrder = orderParam === "asc" ? "asc" : "desc";

  const [searchInput, setSearchInput] = useState(searchParam);
  const [detailSessionId, setDetailSessionId] = useState<number | null>(null);
  const detailOpen = detailSessionId !== null;

  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());

      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }

      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams],
  );

  const { data, isLoading, isFetching, isError } = useSessions(
    {
      page,
      limit: PAGE_SIZE,
      search: searchParam || undefined,
      sortBy,
      order,
    },
    canViewSessions,
  );

  const sessions = (data?.sessions ?? []).filter(
    (session) => !isExpired(session.expiresAt),
  );
  const pagination = data?.pagination ?? {
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  };

  const toggleSort = (column: SortBy) => {
    if (sortBy === column) {
      updateParams({
        sortBy: column,
        order: order === "asc" ? "desc" : "asc",
        page: "1",
      });
    } else {
      updateParams({ sortBy: column, order: "desc", page: "1" });
    }
  };

  const SortIcon = ({ column }: { column: SortBy }) => {
    if (sortBy !== column) {
      return <ArrowUpDown className="ml-1 inline size-3.5 opacity-40" />;
    }
    return order === "asc" ? (
      <ArrowUp className="ml-1 inline size-3.5" />
    ) : (
      <ArrowDown className="ml-1 inline size-3.5" />
    );
  };

  const SortableHead = ({
    column,
    children,
    className = "",
  }: {
    column: SortBy;
    children: ReactNode;
    className?: string;
  }) => (
    <TableHead className={className}>
      <button
        type="button"
        className="inline-flex items-center font-medium text-muted-foreground transition-colors hover:text-foreground"
        onClick={() => toggleSort(column)}
      >
        {children}
        <SortIcon column={column} />
      </button>
    </TableHead>
  );

  const applySearch = () => {
    updateParams({
      search: searchInput.trim() || null,
      page: "1",
    });
  };

  const searchForm = (
    <form
      className="mb-6 flex max-w-md items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        applySearch();
      }}
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={t("searchPlaceholder")}
          className="h-10 rounded-xl border-border bg-card pl-10 pr-9 shadow-xs focus-visible:border-[#0069D3] focus-visible:ring-[#0069D3]/20"
        />
        {searchInput ? (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              if (searchParam) {
                updateParams({ search: null, page: "1" });
              }
            }}
            aria-label={t("clearSearch")}
            className="absolute right-2.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
      <Button
        type="submit"
        className="h-10 shrink-0 rounded-full bg-[#0069D3] px-5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#005bb8] active:scale-[0.98] sm:text-sm cursor-pointer"
      >
        {t("search")}
      </Button>
    </form>
  );

  const sessionListContent =
    !isPermissionLoading && !canViewSessions ? (
    <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center shadow-xs">
      <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <MonitorSmartphone className="size-6" />
      </div>
      <p className="text-base font-semibold text-foreground">
        {t("noPermissionTitle")}
      </p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        {t("noPermissionDescription")}
      </p>
    </div>
  ) : (
    <>
      {isError ? (
        <div className="rounded-2xl border border-destructive/25 bg-destructive/5 px-6 py-12 text-center">
          <p className="text-sm font-medium text-destructive">
            {t("loadFailed")}
          </p>
        </div>
      ) : isLoading ? (
        <SessionsTableSkeleton />
      ) : (
        <div
          className={
            isFetching ? "opacity-60 transition-opacity" : undefined
          }
        >
          {sessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#0069D3]/10 text-[#0069D3] dark:bg-[#0069D3]/20 dark:text-blue-300">
                <MonitorSmartphone className="size-6" />
              </div>
              <p className="text-base font-semibold text-foreground">
                {searchParam ? t("noMatchTitle") : t("emptyTitle")}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                {searchParam
                  ? t("noMatchDescription")
                  : t("emptyDescription")}
              </p>
              {searchParam ? (
                <Button
                  className="mt-5 h-9 rounded-full bg-[#0069D3] px-5 text-xs font-semibold text-white hover:bg-[#005bb8] active:scale-[0.98] sm:text-sm cursor-pointer"
                  onClick={() => updateParams({ search: null, page: "1" })}
                >
                  {t("clearSearch")}
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <SortableHead column="id">
                      {t("colDevice")}
                    </SortableHead>
                    <TableHead>{t("colIpAddress")}</TableHead>
                    <TableHead>{t("colStatus")}</TableHead>
                    <SortableHead column="createdAt">
                      {t("colCreated")}
                    </SortableHead>
                    <SortableHead column="expiresAt">
                      {t("colExpires")}
                    </SortableHead>
                    <TableHead className="w-28 text-right">
                      {t("colActions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session) => {
                    const expired = isExpired(session.expiresAt);
                    return (
                      <TableRow
                        key={session.id}
                        className={
                          session.isCurrent
                            ? "bg-[#0069D3]/[0.03] hover:bg-[#0069D3]/[0.06] dark:bg-[#0069D3]/[0.08] dark:hover:bg-[#0069D3]/[0.12]"
                            : "hover:bg-muted/40"
                        }
                      >
                        <TableCell className="min-w-52 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                                session.isCurrent
                                  ? "bg-[#0069D3]/10 text-[#0069D3] dark:bg-[#0069D3]/20 dark:text-blue-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <MonitorSmartphone className="size-4" />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="truncate font-medium text-foreground max-w-[240px] sm:max-w-[320px]">
                                {session.deviceInfo || t("unknownDevice")}
                              </p>
                              {session.isCurrent ? (
                                <Badge className="h-5 w-fit rounded-full border-transparent bg-[#0069D3] px-2 text-[11px] font-semibold text-white hover:bg-[#0069D3]">
                                  {t("current")}
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-4">
                          <span className="inline-flex rounded-md bg-muted/60 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                            {session.ipAddress || "—"}
                          </span>
                        </TableCell>
                        <TableCell className="py-4">
                          <Badge
                            variant={expired ? "destructive" : "secondary"}
                            className={
                              expired
                                ? "rounded-full"
                                : "inline-flex items-center gap-1.5 rounded-full border-transparent bg-[#0069D3]/10 px-2.5 py-0.5 text-xs font-semibold text-[#0069D3] dark:bg-[#0069D3]/20 dark:text-blue-300"
                            }
                          >
                            {!expired ? (
                              <span className="size-1.5 rounded-full bg-[#0069D3] dark:bg-blue-400" />
                            ) : null}
                            {expired ? t("expired") : t("active")}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-4 text-sm text-muted-foreground">
                          {formatDate(session.createdAt)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-4 text-sm text-muted-foreground">
                          {formatDate(session.expiresAt)}
                        </TableCell>
                        <TableCell className="py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {canViewSessionDetail && (
                              <ViewSessionButton
                                sessionId={session.id}
                                onView={setDetailSessionId}
                              />
                            )}
                            {canRevokeSession && (
                              <RevokeSessionDialog
                                sessionId={session.id}
                                deviceInfo={session.deviceInfo}
                                isCurrent={session.isCurrent}
                                isExpired={expired}
                                onRevoked={() => {
                                  if (detailSessionId === session.id) {
                                    setDetailSessionId(null);
                                  }
                                }}
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          <SessionDetailDialog
            sessionId={detailSessionId}
            open={detailOpen}
            onOpenChange={(open) => {
              if (!open) setDetailSessionId(null);
            }}
          />

          {pagination.totalPages > 1 ? (
            <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
              <p className="text-sm text-muted-foreground">
                {tCommon("pageOfTotal", {
                  page: pagination.page,
                  totalPages: pagination.totalPages,
                  total: pagination.total,
                })}
              </p>
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      label={tCommon("previous")}
                      ariaLabel={tCommon("previous")}
                      onClick={(event) => {
                        event.preventDefault();
                        if (page > 1) {
                          updateParams({ page: String(page - 1) });
                        }
                      }}
                      aria-disabled={page <= 1}
                      className={
                        page <= 1
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                    />
                  </PaginationItem>
                  {getPageNumbers(page, pagination.totalPages).map(
                    (item, index) =>
                      item === "..." ? (
                        <PaginationItem key={`ellipsis-${index}`}>
                          <PaginationEllipsis
                            label={tCommon("morePages")}
                          />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={item}>
                          <PaginationLink
                            href="#"
                            isActive={item === page}
                            onClick={(event) => {
                              event.preventDefault();
                              updateParams({ page: String(item) });
                            }}
                          >
                            {item}
                          </PaginationLink>
                        </PaginationItem>
                      ),
                  )}
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      label={tCommon("next")}
                      ariaLabel={tCommon("next")}
                      onClick={(event) => {
                        event.preventDefault();
                        if (page < pagination.totalPages) {
                          updateParams({ page: String(page + 1) });
                        }
                      }}
                      aria-disabled={page >= pagination.totalPages}
                      className={
                        page >= pagination.totalPages
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          ) : null}
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0069D3]/10 text-[#0069D3] dark:bg-[#0069D3]/20 dark:text-blue-400">
            <MonitorSmartphone className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("description")}
            </p>
          </div>
        </div>

        {canViewSessions && searchForm}
        {sessionListContent}
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans">
      <Header role={role ?? "GUEST"} />

      <main className="flex-1">
        <section className="border-b border-border bg-background">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <nav className="text-xs font-medium text-muted-foreground sm:text-sm">
              <Link href="/" className="transition-colors hover:text-[#0069D3]">
                {tCommon("home")}
              </Link>
              <span className="mx-2 text-border">/</span>
              <span className="text-foreground">
                {t("title")}
              </span>
            </nav>
            <div className="mt-4 flex items-start gap-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0069D3]/10 text-[#0069D3] dark:bg-[#0069D3]/20 dark:text-blue-400">
                <MonitorSmartphone className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {t("title")}
                  </h1>
                  {!isLoading && pagination.total > 0 ? (
                    <span className="inline-flex items-center rounded-full bg-[#0069D3]/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#0069D3] dark:bg-[#0069D3]/20 dark:text-blue-300">
                      {pagination.total}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">
                  {t("description")}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {canViewSessions && searchForm}
          {sessionListContent}
        </div>
      </main>
      <Footer />
    </div>
  );
}
