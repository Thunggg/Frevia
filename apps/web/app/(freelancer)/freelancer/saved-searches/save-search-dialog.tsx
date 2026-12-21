"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Loader2,
  Trash2,
} from "@/components/icons";

import savedSearchApiRequest from "@/apiRequests/saved-search";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  BUDGET_KEYS,
  SORT_KEYS,
  TIME_KEYS,
  translateFilterOption,
} from "@/lib/search-filter-labels";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Input } from "@repo/ui/components/shadcn/input";
import { Label } from "@repo/ui/components/shadcn/label";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import type { JobCategoryBrowseItemType, SavedSearchType } from "@shared/types";

import { SavedSearchDetailDialog } from "./saved-search-detail-dialog";

// ==========================================
// Helper functions for parameter normalization & matching
// ==========================================

export function getSavedSearchErrorMessage(
  error: unknown,
  fallbackMessage: string,
  limitReachedMessage?: string,
  duplicateNameMessage?: string,
): string {
  if (error && typeof error === "object") {
    const apiError = (
      error as {
        response?: {
          error?: {
            message?: string;
            details?: Array<{ message?: string }>;
          };
        };
      }
    ).response?.error;

    const details = apiError?.details;
    if (Array.isArray(details)) {
      for (const issue of details) {
        if (
          issue.message === "Error.SavedSearchDuplicateName" ||
          issue.message?.includes("DuplicateName")
        ) {
          return duplicateNameMessage || fallbackMessage;
        }
        if (
          issue.message === "Error.SavedSearchLimitExceeded" ||
          issue.message?.includes("LimitExceeded")
        ) {
          return limitReachedMessage || fallbackMessage;
        }
      }
    }
    if (
      apiError?.message === "Error.SavedSearchDuplicateName" ||
      apiError?.message?.includes("DuplicateName")
    ) {
      return duplicateNameMessage || fallbackMessage;
    }
    if (
      apiError?.message === "Error.SavedSearchLimitExceeded" ||
      apiError?.message?.includes("LimitExceeded")
    ) {
      return limitReachedMessage || fallbackMessage;
    }
    if (typeof (error as { message?: unknown }).message === "string") {
      const msg = (error as { message: string }).message;
      if (msg.includes("DuplicateName")) {
        return duplicateNameMessage || fallbackMessage;
      }
      if (msg.includes("LimitExceeded") || msg.includes("limit")) {
        return limitReachedMessage || fallbackMessage;
      }
      if (
        msg &&
        msg !== "Request failed" &&
        msg !== "Bad Request" &&
        msg !== "Validation failed"
      ) {
        return msg;
      }
    }
  }
  return fallbackMessage;
}

export function cleanSearchParams(
  rawParams: Record<string, unknown>,
): Record<string, string> {
  const result: Record<string, string> = {};

  const query = rawParams.q ?? rawParams.keyword;
  if (query !== undefined && query !== null && String(query).trim()) {
    result.q = String(query).trim();
  }

  for (const [key, value] of Object.entries(rawParams || {})) {
    if (
      key === "page" ||
      key === "limit" ||
      key === "q" ||
      key === "keyword" ||
      value === undefined ||
      value === null ||
      value === "" ||
      value === "all"
    ) {
      continue;
    }
    if (key === "sort" && String(value).trim().toLowerCase() === "newest") {
      continue;
    }
    result[key] = String(value).trim();
  }
  return result;
}

export function normalizeCanonicalParams(
  rawParams: Record<string, unknown>,
): Record<string, string> {
  const normalized: Record<string, string> = {};

  // Chuẩn hóa q / keyword thành canonical 'q'
  const query = rawParams.q ?? rawParams.keyword;
  if (query !== undefined && query !== null) {
    const trimmedQ = String(query).trim().toLowerCase();
    if (trimmedQ) {
      normalized.q = trimmedQ;
    }
  }

  for (const [key, value] of Object.entries(rawParams || {})) {
    if (
      key === "page" ||
      key === "limit" ||
      key === "q" ||
      key === "keyword" ||
      value === undefined ||
      value === null
    ) {
      continue;
    }

    const strValue = String(value).trim();
    if (!strValue || strValue === "all") continue;

    // Bỏ qua giá trị mặc định của sort là "newest"
    if (key === "sort" && strValue.toLowerCase() === "newest") continue;

    // Với các trường đa giá trị dạng chuỗi phân cách dấu phẩy (category, skill):
    // Tách mảng, loại bỏ phần tử rỗng, chuyển chữ thường và sắp xếp theo bảng chữ cái
    if (key === "category" || key === "skill") {
      const sortedTokens = strValue
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
        .sort()
        .join(",");
      if (sortedTokens) {
        normalized[key] = sortedTokens;
      }
      continue;
    }

    normalized[key] = strValue.toLowerCase();
  }

  return normalized;
}

export function normalizedSearchEntries(
  params: Record<string, unknown>,
): [string, string][] {
  const normalized = normalizeCanonicalParams(params);
  return Object.entries(normalized).sort(([a], [b]) => a.localeCompare(b));
}

export function matchesSearch(
  current: Record<string, unknown>,
  saved: SavedSearchType,
): boolean {
  const currentEntries = normalizedSearchEntries(current);
  const savedEntries = normalizedSearchEntries(
    (saved.searchParams ?? {}) as Record<string, unknown>,
  );
  if (currentEntries.length !== savedEntries.length) return false;
  return JSON.stringify(currentEntries) === JSON.stringify(savedEntries);
}

export function buildFilterBreakdown(
  params: Record<string, unknown>,
  categories: JobCategoryBrowseItemType[] = [],
  tFindWork: (key: string) => string,
  tSaved: (key: string) => string,
) {
  const list: { label: string; value: string }[] = [];
  const query = (params.q || params.keyword) as string | undefined;
  if (query && String(query).trim()) {
    list.push({ label: tSaved("filterSearch"), value: String(query).trim() });
  }

  const categorySlug = params.category as string | undefined;
  if (categorySlug && categorySlug !== "all") {
    const slugs = String(categorySlug)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const names = slugs
      .map((slug) => categories.find((c) => c.slug === slug)?.name || slug)
      .join(", ");
    if (names) {
      list.push({
        label: tSaved("filterCategory") || "Category",
        value: names,
      });
    }
  }

  if (params.budget && params.budget !== "all") {
    list.push({
      label: tSaved("filterBudget"),
      value: translateFilterOption(
        tFindWork,
        BUDGET_KEYS,
        String(params.budget),
      ),
    });
  } else if (params.budgetMin || params.budgetMax) {
    const min = params.budgetMin ? `$${params.budgetMin}` : "$0";
    const max = params.budgetMax ? `$${params.budgetMax}` : "∞";
    list.push({
      label: tSaved("filterBudget"),
      value: `${min} – ${max}`,
    });
  }

  if (params.skill && String(params.skill).trim()) {
    list.push({
      label: tSaved("filterSkill") || "Skill",
      value: String(params.skill),
    });
  }

  if (params.hiringType && params.hiringType !== "all") {
    list.push({
      label: tSaved("filterHiringType") || "Hiring type",
      value:
        params.hiringType === "SINGLE"
          ? tFindWork("modal.hiringTypeSingle")
          : tFindWork("modal.hiringTypeMultiple"),
    });
  }

  if (params.time && params.time !== "all") {
    list.push({
      label: tSaved("filterPosted"),
      value: translateFilterOption(tFindWork, TIME_KEYS, String(params.time)),
    });
  }

  if (params.sort && params.sort !== "newest") {
    list.push({
      label: tSaved("filterSort"),
      value: translateFilterOption(tFindWork, SORT_KEYS, String(params.sort)),
    });
  }

  return list;
}

function getDefaultSearchName(
  params: Record<string, unknown>,
  categories: JobCategoryBrowseItemType[] = [],
  tSaved: (key: string) => string,
): string {
  const query = (params.q || params.keyword) as string | undefined;
  if (query && String(query).trim()) {
    return String(query).trim();
  }
  const categorySlug = params.category as string | undefined;
  if (categorySlug && categorySlug !== "all") {
    const firstSlug = String(categorySlug).split(",")[0]?.trim();
    const cat = categories.find((c) => c.slug === firstSlug);
    if (cat?.name) return cat.name;
  }
  if (params.skill && String(params.skill).trim()) {
    return (
      String(params.skill).split(",")[0]?.trim() || tSaved("allOpenProjects")
    );
  }
  return tSaved("allOpenProjects");
}

function formatDate(isoOrDate: string | Date | undefined): string {
  if (!isoOrDate) return "";
  try {
    const d = new Date(isoOrDate);
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

// ==========================================
// 1. SaveSearchModal (Button 1: Save current search)
// ==========================================

export type SaveSearchModalProps = {
  searchParams: Record<string, string>;
  savedSearches: SavedSearchType[];
  categories?: JobCategoryBrowseItemType[];
  onSaved?: (savedItem?: SavedSearchType) => void;
  onOpenSavedSearches?: () => void;
};

export function SaveSearchModal({
  searchParams,
  savedSearches = [],
  categories = [],
  onSaved,
}: SaveSearchModalProps) {
  const t = useTranslations("savedSearches");
  const tFindWork = useTranslations("findWork");
  const { can } = useActionPermission();
  const canCreateSavedSearch = can("POST", "/api/saved-searches");
  const canUpdateSavedSearch = can("PATCH", "/api/saved-searches/:id");

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLimitReached = savedSearches.length >= 30;
  const matchingSavedSearch = savedSearches.find((s) =>
    matchesSearch(searchParams, s),
  );
  const isCurrentSearchSaved = Boolean(matchingSavedSearch);

  const defaultName = getDefaultSearchName(searchParams, categories, t);
  const filterList = buildFilterBreakdown(
    searchParams,
    categories,
    tFindWork,
    t,
  );

  const trimmedName = name.trim().toLowerCase();
  const isNameChanged = matchingSavedSearch
    ? name.trim() !== matchingSavedSearch.name.trim()
    : true;

  const isNameDuplicate =
    trimmedName.length > 0 &&
    savedSearches.some(
      (s) =>
        (matchingSavedSearch ? s.id !== matchingSavedSearch.id : true) &&
        s.name.trim().toLowerCase() === trimmedName,
    );

  const isSaveDisabled =
    isSubmitting ||
    !name.trim() ||
    isNameDuplicate ||
    (isCurrentSearchSaved ? !isNameChanged : isLimitReached);

  const handleOpen = () => {
    setName(matchingSavedSearch?.name || defaultName);
    setOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (isNameDuplicate) {
      toastError({ message: t("duplicateNameWarning") });
      return;
    }
    if (isCurrentSearchSaved && !isNameChanged) return;

    setIsSubmitting(true);
    try {
      if (matchingSavedSearch && canUpdateSavedSearch) {
        const res = await savedSearchApiRequest.update(matchingSavedSearch.id, {
          name: name.trim(),
        });
        toastSuccess({ message: t("saved") });
        setOpen(false);
        onSaved?.(res.data);
      } else if (canCreateSavedSearch) {
        if (isLimitReached) {
          toastError({ message: t("limitReached") });
          return;
        }
        const cleanParams = cleanSearchParams(searchParams);
        const res = await savedSearchApiRequest.create({
          name: name.trim(),
          searchParams: cleanParams,
        });
        toastSuccess({ message: t("saved") });
        setOpen(false);
        onSaved?.(res.data);
      }
    } catch (error) {
      toastError({
        message: getSavedSearchErrorMessage(
          error,
          t("saveFailed"),
          t("limitReached"),
          t("duplicateNameWarning"),
        ),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canCreateSavedSearch) return null;

  return (
    <>
      {isCurrentSearchSaved ? (
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex h-9 min-w-fit shrink-0 cursor-pointer items-center gap-2 rounded-none border border-[#0069d3]/35 bg-[#0069d3]/10 px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap text-[#0069d3] transition-colors hover:bg-[#0069d3]/15 dark:border-[#388efa]/35 dark:bg-[#388efa]/15 dark:text-[#388efa]"
          title={t("currentSaved")}
        >
          <BookmarkCheck className="size-3.5 shrink-0" />
          <span className="whitespace-nowrap">{t("currentSaved")}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpen}
          disabled={isLimitReached}
          className="inline-flex h-9 min-w-fit shrink-0 cursor-pointer items-center gap-2 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] whitespace-nowrap text-[#090a0c] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-[#121416] dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
          title={isLimitReached ? t("limitReached") : t("saveSearch")}
        >
          <BookmarkPlus className="size-3.5 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
          <span className="whitespace-nowrap">{tFindWork("searchPage.saveSearch")}</span>
        </button>
      )}

      {/* Dialog for Save Search */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] overflow-hidden rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-lg dark:border-white/12 dark:bg-[#121416]">
          <DialogHeader>
            <DialogTitle className="text-base font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
              {t("saveSearch")}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {isCurrentSearchSaved
                ? t("alreadySavedHint", {
                    name: matchingSavedSearch?.name ?? "",
                  })
                : t("confirmHint", { name: defaultName })}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="my-2 space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="saved-search-name-input"
                className="text-xs font-medium text-[#090a0c] dark:text-[#f0f2f5]"
              >
                {t("nameLabel")}
              </Label>
              <Input
                id="saved-search-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("namePlaceholder")}
                maxLength={100}
                className="h-10 w-full rounded-none border-[#090a0c]/15 bg-[#f4f5f7] px-3.5 text-xs shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
                autoFocus
                required
              />
              {isNameDuplicate && (
                <div className="flex items-center gap-1.5 pt-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  <span>{t("duplicateNameWarning")}</span>
                </div>
              )}
            </div>

            {/* Active Criteria breakdown */}
            <div className="space-y-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3.5 text-xs dark:border-white/10 dark:bg-[#1a1d21]">
              <span className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                {t("filtersTitle")}
              </span>
              {filterList.length > 0 ? (
                <div className="space-y-1.5">
                  {filterList.map((f) => (
                    <div
                      key={f.label}
                      className="flex items-start justify-between gap-3 text-xs"
                    >
                      <span className="shrink-0 font-medium text-[#686c72] dark:text-[#9a9fa5]">
                        {f.label}:
                      </span>
                      <span className="max-w-[70%] text-right font-semibold break-words text-[#090a0c] dark:text-[#f0f2f5]">
                        {f.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="italic text-[#686c72] dark:text-[#9a9fa5]">
                  {t("allOpenProjects")}
                </span>
              )}
            </div>

            <DialogFooter className="flex items-center justify-end gap-2.5 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 px-4 text-xs shadow-none dark:border-white/15"
                disabled={isSubmitting}
                onClick={() => setOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                className="h-9 min-w-[120px] cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 text-xs font-medium whitespace-nowrap text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                disabled={isSaveDisabled}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    <span>{t("saving")}</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="mr-1.5 size-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{t("saveSearch")}</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ==========================================
// 2. SavedSearchesDialog (Button 2: View and manage saved searches)
// ==========================================

export type SavedSearchesDialogProps = {
  savedSearches: SavedSearchType[];
  currentSearchParams?: Record<string, string>;
  categories?: JobCategoryBrowseItemType[];
  onApply: (savedSearch: SavedSearchType) => void;
  onChanged?: (updatedItem?: SavedSearchType) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function SavedSearchesDialog({
  savedSearches = [],
  currentSearchParams = {},
  categories = [],
  onApply,
  onChanged,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: SavedSearchesDialogProps) {
  const t = useTranslations("savedSearches");
  const tFindWork = useTranslations("findWork");
  const { can } = useActionPermission();
  const canViewSavedSearches = can("GET", "/api/saved-searches");
  const canDeleteSavedSearch = can("DELETE", "/api/saved-searches/:id");

  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const setOpen = setControlledOpen || setUncontrolledOpen;

  const [deletingItem, setDeletingItem] = useState<SavedSearchType | null>(null);
  const [viewingItem, setViewingItem] = useState<SavedSearchType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const searchSummary = (params: SavedSearchType["searchParams"]) => {
    const list = buildFilterBreakdown(
      (params ?? {}) as Record<string, unknown>,
      categories,
      tFindWork,
      t,
    );
    return list.length > 0
      ? list.map((item) => `${item.label}: ${item.value}`).join(" • ")
      : t("allOpenProjects");
  };

  const handleDelete = async () => {
    if (!deletingItem || !canDeleteSavedSearch) return;
    setIsSubmitting(true);
    try {
      await savedSearchApiRequest.delete(deletingItem.id);
      toastSuccess({ message: t("deleted") });
      setDeletingItem(null);
      onChanged?.();
    } catch (error) {
      toastError({
        message: getSavedSearchErrorMessage(error, t("deleteFailed")),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canViewSavedSearches) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 min-w-fit shrink-0 cursor-pointer items-center gap-2 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] whitespace-nowrap text-[#4b5563] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/15 dark:bg-[#121416] dark:text-[#9a9fa5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
      >
        <Bookmark className="size-3.5 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
        <span className="whitespace-nowrap">
          {tFindWork("searchPage.savedSearches", {
            count: savedSearches.length,
          })}
        </span>
      </button>

      {/* Main Saved Searches Dialog */}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="max-h-[min(40rem,calc(100dvh-2rem))] overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-xl dark:border-white/12 dark:bg-[#121416]">
          <DialogHeader>
            <div className="flex items-center justify-between pr-6">
              <DialogTitle className="text-base font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("dialogTitle")}
              </DialogTitle>
              <span className="inline-flex items-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-[#686c72] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {t("limitIndicator", { count: savedSearches.length })}
              </span>
            </div>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("dialogDescription")}
            </DialogDescription>
          </DialogHeader>

          {/* Saved Searches List */}
          <div className="my-2 divide-y divide-[#090a0c]/10 overflow-hidden rounded-none border border-[#090a0c]/12 dark:divide-white/10 dark:border-white/10">
            {savedSearches.length === 0 ? (
              <div className="space-y-2 px-4 py-10 text-center">
                <Bookmark className="mx-auto size-8 text-[#686c72]/60 dark:text-[#9a9fa5]/60" />
                <p className="text-xs font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("emptyTitle")}
                </p>
                <p className="mx-auto max-w-sm text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {t("emptyList")}
                </p>
              </div>
            ) : (
              savedSearches.map((savedSearch) => {
                const isCurrent = matchesSearch(
                  currentSearchParams,
                  savedSearch,
                );
                return (
                  <div
                    key={savedSearch.id}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21] ${
                      isCurrent ? "bg-[#0069d3]/6 dark:bg-[#388efa]/10" : ""
                    }`}
                  >
                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={() => {
                        onApply(savedSearch);
                        setOpen(false);
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="block truncate text-xs font-semibold text-[#090a0c] transition-colors hover:text-[#0069d3] sm:text-sm dark:text-[#f0f2f5] dark:hover:text-[#388efa]">
                          {savedSearch.name}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#0069d3] dark:border-[#388efa]/35 dark:bg-[#388efa]/15 dark:text-[#388efa]">
                            <Check className="size-2.5" />
                            {t("currentActive")}
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 block truncate text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                        {searchSummary(savedSearch.searchParams)}
                      </span>
                      {savedSearch.createdAt && (
                        <span className="mt-0.5 block font-mono text-[10px] text-[#686c72]/80 dark:text-[#9a9fa5]/80">
                          {t("savedAt", {
                            date: formatDate(savedSearch.createdAt),
                          })}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 cursor-pointer rounded-none px-2.5 font-mono text-[11px] uppercase tracking-[0.04em] text-[#0069d3] hover:bg-[#0069d3]/10 dark:text-[#388efa] dark:hover:bg-[#388efa]/15"
                        onClick={() => setViewingItem(savedSearch)}
                      >
                        {t("viewDetails")}
                      </Button>

                      {canDeleteSavedSearch && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 cursor-pointer rounded-none text-[#686c72] hover:bg-[#e7000b]/10 hover:text-[#e7000b] dark:text-[#9a9fa5] dark:hover:bg-[#ff6467]/15 dark:hover:text-[#ff6467]"
                          title={t("delete")}
                          aria-label={t("deleteAria", {
                            name: savedSearch.name,
                          })}
                          onClick={() => setDeletingItem(savedSearch)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Dialog Footer Link */}
          <div className="border-t border-[#090a0c]/10 pt-2 text-center dark:border-white/10">
            <Button
              asChild
              variant="ghost"
              className="w-full rounded-none font-mono text-xs uppercase tracking-[0.06em] text-[#0069d3] hover:bg-[#f4f5f7] dark:text-[#388efa] dark:hover:bg-[#1a1d21]"
              onClick={() => setOpen(false)}
            >
              <Link
                href="/freelancer/saved-searches"
                className="inline-flex items-center justify-center gap-1.5"
              >
                <span>{t("manageTitle")}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Popup Dialog */}
      <SavedSearchDetailDialog
        savedSearch={viewingItem}
        open={Boolean(viewingItem)}
        onOpenChange={(nextOpen) => !nextOpen && setViewingItem(null)}
        categories={categories}
        onApply={(savedSearch) => {
          onApply(savedSearch);
          setOpen(false);
        }}
      />

      {/* Delete Confirmation Dialog */}
      {deletingItem ? (
        <Dialog
          open
          onOpenChange={(nextOpen) => !nextOpen && setDeletingItem(null)}
        >
          <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-sm dark:border-white/12 dark:bg-[#121416]">
            <DialogHeader>
              <DialogTitle className="text-base font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("deleteTitle")}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("deleteHint", { name: deletingItem.name })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-3 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 text-xs shadow-none dark:border-white/15"
                disabled={isSubmitting}
                onClick={() => setDeletingItem(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="h-9 cursor-pointer rounded-none bg-[#e7000b] text-xs font-medium text-white shadow-none hover:bg-[#c80009]"
                disabled={isSubmitting}
                onClick={handleDelete}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    {t("deleting")}
                  </>
                ) : (
                  t("delete")
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}

// ==========================================
// Backward compatibility wrapper
// ==========================================
export function SaveSearchDialog({
  searchParams,
  savedSearches = [],
  onApply,
  onChanged,
}: {
  searchParams: Record<string, string>;
  savedSearches: SavedSearchType[];
  onApply: (savedSearch: SavedSearchType) => void;
  onChanged?: (updatedItem?: SavedSearchType) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <SaveSearchModal
        searchParams={searchParams}
        savedSearches={savedSearches}
        onSaved={onChanged}
      />
      <SavedSearchesDialog
        savedSearches={savedSearches}
        currentSearchParams={searchParams}
        onApply={onApply}
        onChanged={onChanged}
      />
    </div>
  );
}
