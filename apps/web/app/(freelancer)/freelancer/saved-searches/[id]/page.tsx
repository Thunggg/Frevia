import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Search, SlidersHorizontal } from "@/components/icons";

import savedSearchServerRequest from "@/apiRequests/saved-search.server";
import {
  BUDGET_KEYS,
  SORT_KEYS,
  TIME_KEYS,
  translateFilterOption,
} from "@/lib/search-filter-labels";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import type { SavedSearchType } from "@shared/types";

export async function generateMetadata() {
  const t = await getTranslations("savedSearches");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

function toFindWorkHref(searchParams: SavedSearchType["searchParams"]) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query
    ? `/freelancer/search/jobs?${query}`
    : "/freelancer/search/jobs";
}

export default async function FreelancerSavedSearchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const savedSearchId = Number(id);
  if (!Number.isInteger(savedSearchId) || savedSearchId <= 0) notFound();

  const savedSearch =
    await savedSearchServerRequest.getSavedSearchDetail(savedSearchId);
  if (!savedSearch) notFound();

  const t = await getTranslations("savedSearches");
  const tFindWork = await getTranslations("findWork");

  const filterName = (name: string) => {
    if (name === "keyword" || name === "q") return t("filterSearch");
    if (name === "category") return t("filterCategory") || "Category";
    if (name === "skill") return t("filterSkill") || "Skill";
    if (name === "hiringType") return t("filterHiringType") || "Hiring type";
    if (name === "budget" || name === "budgetMin" || name === "budgetMax")
      return t("filterBudget");
    if (name === "time") return t("filterPosted");
    if (name === "sort") return t("filterSort");

    // Filter lạ (chưa có trong bảng dịch) vẫn hiển thị dạng đọc được.
    return name
      .replace(/([A-Z])/g, " $1")
      .replaceAll("-", " ")
      .replace(/^./, (value) => value.toUpperCase());
  };

  const filterValue = (name: string, value: unknown) => {
    if (typeof value === "string") {
      if (name === "budget")
        return translateFilterOption(tFindWork, BUDGET_KEYS, value);
      if (name === "time")
        return translateFilterOption(tFindWork, TIME_KEYS, value);
      if (name === "sort")
        return translateFilterOption(tFindWork, SORT_KEYS, value);
      return value;
    }
    if (typeof value === "number" || typeof value === "boolean")
      return String(value);
    if (Array.isArray(value)) return value.map(String).join(", ");
    return JSON.stringify(value);
  };

  const filters = Object.entries(savedSearch.searchParams);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#ffffff] font-sans text-[#090a0c] dark:bg-[#090a0c] dark:text-[#f0f2f5]">
      <main className="flex-1">
        <section className="border-b border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
          <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:px-8">
            <Button
              asChild
              variant="ghost"
              className="-ml-3 gap-2 rounded-none font-mono text-xs uppercase tracking-[0.06em] text-[#686c72] hover:bg-transparent hover:text-[#0069d3] dark:text-[#9a9fa5] dark:hover:text-[#388efa]"
            >
              <Link href="/freelancer/saved-searches">
                <ArrowLeft className="size-4" />
                {t("breadcrumb")}
              </Link>
            </Button>
            <div className="mt-4 flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]">
                <SlidersHorizontal className="size-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0069d3] dark:text-[#388efa]">
                  {t("detailBadge")}
                </p>
                <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
                  {savedSearch.name}
                </h1>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 sm:p-6 dark:border-white/10 dark:bg-[#121416]">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("filtersTitle")}
            </h2>
            {filters.length ? (
              <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                {filters.map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] px-4 py-3 dark:border-white/10 dark:bg-[#1a1d21]"
                  >
                    <dt className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                      {filterName(key)}
                    </dt>
                    <dd className="mt-1 break-words text-sm font-medium">
                      {filterValue(key, value)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="mt-5 rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] px-4 py-5 text-sm text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {t("allProjectsDefault")}
              </div>
            )}
            <div className="mt-6 flex flex-col gap-3 border-t border-[#090a0c]/10 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
              <Badge
                variant="secondary"
                className="w-fit rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] font-mono text-[11px] font-normal text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
              >
                {t("detailIdBadge", { id: savedSearch.id })}
              </Badge>
              <Button
                asChild
                className="h-10 rounded-none border border-[#090a0c] bg-[#090a0c] px-5 text-xs font-medium text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              >
                <Link href={toFindWorkHref(savedSearch.searchParams)}>
                  <Search className="mr-2 size-4" />
                  {t("viewMatchingJobs")}
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
