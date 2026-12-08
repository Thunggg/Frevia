"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Search, SlidersHorizontal } from "@/components/icons";

import {
  BUDGET_KEYS,
  SORT_KEYS,
  TIME_KEYS,
  translateFilterOption,
} from "@/lib/search-filter-labels";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import type { JobCategoryBrowseItemType, SavedSearchType } from "@shared/types";

type SavedSearchDetailDialogProps = {
  savedSearch: SavedSearchType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories?: JobCategoryBrowseItemType[];
  onApply?: (savedSearch: SavedSearchType) => void;
};

function toFindWorkHref(searchParams: SavedSearchType["searchParams"]) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams ?? {})) {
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

export function SavedSearchDetailDialog({
  savedSearch,
  open,
  onOpenChange,
  categories = [],
  onApply,
}: SavedSearchDetailDialogProps) {
  const t = useTranslations("savedSearches");
  const tFindWork = useTranslations("findWork");
  const format = useFormatter();

  if (!savedSearch) return null;

  const filterName = (name: string) => {
    if (name === "keyword" || name === "q") return t("filterSearch");
    if (name === "category") return t("filterCategory");
    if (name === "skill") return t("filterSkill");
    if (name === "hiringType") return t("filterHiringType");
    if (name === "budget" || name === "budgetMin" || name === "budgetMax")
      return t("filterBudget");
    if (name === "time") return t("filterPosted");
    if (name === "sort") return t("filterSort");

    return name
      .replace(/([A-Z])/g, " $1")
      .replaceAll("-", " ")
      .replace(/^./, (value) => value.toUpperCase());
  };

  const filterValue = (name: string, value: unknown) => {
    if (typeof value === "string") {
      if (name === "category") {
        const names = value
          .split(",")
          .map((slug) => slug.trim())
          .filter(Boolean)
          .map(
            (slug) => categories.find((c) => c.slug === slug)?.name || slug,
          );
        return names.length ? names.join(", ") : value;
      }
      if (name === "budget")
        return translateFilterOption(tFindWork, BUDGET_KEYS, value);
      if (name === "time")
        return translateFilterOption(tFindWork, TIME_KEYS, value);
      if (name === "sort")
        return translateFilterOption(tFindWork, SORT_KEYS, value);
      if (name === "hiringType")
        return value === "SINGLE"
          ? tFindWork("modal.hiringTypeSingle")
          : tFindWork("modal.hiringTypeMultiple");
      return value;
    }
    if (typeof value === "number" || typeof value === "boolean")
      return String(value);
    if (Array.isArray(value)) return value.map(String).join(", ");
    return JSON.stringify(value);
  };

  const filters = Object.entries(savedSearch.searchParams ?? {});
  const savedAtLabel = format.dateTime(new Date(savedSearch.createdAt), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-lg dark:border-white/12 dark:bg-[#121416]">
        <DialogHeader>
          <div className="flex items-start gap-3.5 pr-6">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]">
              <SlidersHorizontal className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#0069d3] dark:text-[#388efa]">
                {t("detailBadge")}
              </p>
              <DialogTitle className="mt-0.5 break-words text-lg font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {savedSearch.name}
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("savedAt", { date: savedAtLabel })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="my-2 space-y-2.5">
          <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
            {t("filtersTitle")}
          </h3>
          {filters.length > 0 ? (
            <dl className="grid max-h-64 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {filters.map(([key, value]) => (
                <div
                  key={key}
                  className="rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] px-3.5 py-2.5 dark:border-white/10 dark:bg-[#1a1d21]"
                >
                  <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                    {filterName(key)}
                  </dt>
                  <dd className="mt-0.5 break-words text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                    {filterValue(key, value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] px-4 py-4 text-xs text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
              {t("allProjectsDefault")}
            </div>
          )}
        </div>

        <DialogFooter className="mt-3 flex flex-col-reverse gap-2 border-t border-[#090a0c]/10 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <Badge
            variant="secondary"
            className="w-fit rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] font-mono text-[10.5px] font-normal text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
          >
            {t("detailIdBadge", { id: savedSearch.id })}
          </Badge>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent px-4 text-xs shadow-none hover:border-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:border-white/40 dark:hover:bg-[#1a1d21]"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>

            {onApply ? (
              <Button
                type="button"
                size="sm"
                className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 text-xs font-medium text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                onClick={() => {
                  onApply(savedSearch);
                  onOpenChange(false);
                }}
              >
                <Search className="mr-1.5 size-3.5" />
                {t("viewMatchingJobs")}
              </Button>
            ) : (
              <Button
                asChild
                size="sm"
                className="h-9 rounded-none border border-[#090a0c] bg-[#090a0c] px-4 text-xs font-medium text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              >
                <Link href={toFindWorkHref(savedSearch.searchParams)}>
                  <Search className="mr-1.5 size-3.5" />
                  {t("viewMatchingJobs")}
                </Link>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
