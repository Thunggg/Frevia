"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { ArrowUpRight, Search } from "@/components/icons";
import { ClientProfileSheet } from "@/components/profile/client-profile-sheet";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import { ClientDirectoryGridSkeleton } from "../../_components/freelancer-browse-skeletons";

export function ClientDirectory() {
  const t = useTranslations("clientDirectory");
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const query = useQuery({
    queryKey: ["client-directory", search, page],
    queryFn: async () =>
      (await accountProfileApi.findClients(search, page)).data,
    staleTime: 30_000,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearch(draft.trim());
  }

  return (
    <section className="space-y-5" aria-label={t("title")}>
      <div className="border-b border-[var(--lp-ring)] pb-4">
        <h2 className="text-xl font-medium tracking-[-0.02em] text-[var(--lp-fg)]">
          {t("title")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-[var(--lp-fg-muted)]">
          {t("description")}
        </p>
      </div>

      <form
        onSubmit={submit}
        className="flex flex-col gap-2 border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-2.5 sm:flex-row sm:items-center"
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
          <label htmlFor="client-search" className="sr-only">
            {t("searchLabel")}
          </label>
          <input
            id="client-search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={100}
            placeholder={t("searchPlaceholder")}
            className="h-10 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] pr-4 pl-10 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none sm:text-sm"
          />
        </div>
        <Button
          type="submit"
          className="h-10 shrink-0 cursor-pointer rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-5 font-mono text-xs uppercase tracking-[0.08em] text-[var(--lp-inv-fg)] shadow-none transition-colors hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
        >
          {t("search")}
        </Button>
      </form>

      {query.isPending ? (
        <ClientDirectoryGridSkeleton label={t("loading")} />
      ) : query.isError ? (
        <div
          role="alert"
          className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-8 text-center"
        >
          <p className="text-sm text-[var(--lp-fg-muted)]">{t("loadError")}</p>
          <Button
            variant="outline"
            className="mt-4 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-xs uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
            onClick={() => void query.refetch()}
          >
            {t("retry")}
          </Button>
        </div>
      ) : query.data.data.length === 0 ? (
        <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] p-10 text-center">
          <div className="mx-auto mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
            <Search className="size-5" />
          </div>
          <h3 className="text-base font-medium text-[var(--lp-fg)]">
            {t("emptyTitle")}
          </h3>
          <p className="mt-1.5 text-xs text-[var(--lp-fg-muted)]">
            {t("emptyDescription")}
          </p>
          {search && (
            <Button
              variant="outline"
              className="mt-4 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-xs uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
              onClick={() => {
                setDraft("");
                setSearch("");
                setPage(1);
              }}
            >
              {t("clearSearch")}
            </Button>
          )}
        </div>
      ) : (
        <>
          <p
            className="font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]"
            aria-live="polite"
          >
            {t("results", { count: query.data.total })}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {query.data.data.map((client) => {
              const name =
                client.companyName?.trim() ||
                client.displayName?.trim() ||
                t("unnamed");
              return (
                <button
                  key={client.userId}
                  type="button"
                  onClick={() => setSelectedClientId(client.userId)}
                  className="group flex cursor-pointer flex-col rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 text-left transition-colors hover:border-[var(--lp-accent)] hover:bg-[var(--lp-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lp-accent)]"
                >
                  <div className="flex items-center gap-3.5">
                    <Avatar className="size-12 shrink-0 rounded-none border border-[var(--lp-ring)]">
                      <AvatarImage
                        src={client.avatarUrl ?? undefined}
                        alt={name}
                        className="rounded-none object-cover"
                      />
                      <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs font-semibold text-[var(--lp-fg)]">
                        {name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-semibold text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)]">
                        {name}
                      </h3>
                      {client.displayName && client.displayName !== name && (
                        <p className="truncate font-mono text-[11px] text-[var(--lp-fg-muted)]">
                          {client.displayName}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-4 mb-5 line-clamp-3 text-xs leading-relaxed text-[var(--lp-fg-muted)] sm:text-sm">
                    {client.companyDescription?.trim() ||
                      client.bio?.trim() ||
                      t("noDescription")}
                  </p>
                  <span className="mt-auto inline-flex w-full items-center justify-between border-t border-[var(--lp-ring)] pt-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-sub)] transition-colors group-hover:text-[var(--lp-accent)]">
                    <span>{t("viewProfile")}</span>
                    <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
          {query.data.totalPages > 1 && (
            <nav
              aria-label={t("pagination")}
              className="flex items-center justify-between gap-3 border-t border-[var(--lp-ring)] pt-4"
            >
              <Button
                variant="outline"
                className="h-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                disabled={page === 1 || query.isFetching}
                onClick={() => setPage((value) => value - 1)}
              >
                {t("previous")}
              </Button>
              <span className="font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                {t("page", { page, total: query.data.totalPages })}
              </span>
              <Button
                variant="outline"
                className="h-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent px-4 font-mono text-[11px] uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                disabled={page >= query.data.totalPages || query.isFetching}
                onClick={() => setPage((value) => value + 1)}
              >
                {t("next")}
              </Button>
            </nav>
          )}
        </>
      )}
      <ClientProfileSheet
        userId={selectedClientId}
        open={selectedClientId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedClientId(null);
        }}
      />
    </section>
  );
}
