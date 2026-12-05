"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, ChevronUp } from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import type { JobCategoryBrowseItemType } from "@shared/types";

export interface HomeFiltersState {
  category?: string | null;
  budget?: string | null;
  budgetType?: "FIXED_PRICE" | null;
  proposals?: string[] | null;
  verified?: boolean | null;
  hiringType?: "SINGLE" | "MULTIPLE" | null;
  time?: string | null;
}

interface HomeFiltersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: JobCategoryBrowseItemType[];
  currentFilters: HomeFiltersState;
  onApply: (filters: HomeFiltersState) => void;
}

const PROPOSAL_DEFS = [
  { id: "fewer-than-5", key: "modal.proposalsFewerThan5" },
  { id: "5-to-10", key: "modal.proposals5To10" },
  { id: "10-to-15", key: "modal.proposals10To15" },
  { id: "15-to-20", key: "modal.proposals15To20" },
  { id: "20-to-50", key: "modal.proposals20To50" },
] as const;

const BUDGET_DEFS = [
  { id: "under-500", key: "modal.under500" },
  { id: "500-1000", key: "modal.500to1000" },
  { id: "1000-5000", key: "modal.1000to5000" },
  { id: "5000-plus", key: "modal.over5000" },
] as const;

const TIME_DEFS = [
  { id: "today", key: "modal.today" },
  { id: "last-3-days", key: "modal.last3Days" },
  { id: "last-7-days", key: "modal.last7Days" },
  { id: "last-30-days", key: "modal.last30Days" },
] as const;

export function HomeFiltersModal({
  open,
  onOpenChange,
  categories = [],
  currentFilters,
  onApply,
}: HomeFiltersModalProps) {
  const t = useTranslations("findWork");

  // Local temporary states for modal before applying
  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    currentFilters.category ?? null,
  );
  const [selectedBudget, setSelectedBudget] = useState<string | null>(
    currentFilters.budget ?? null,
  );
  const [selectedProposals, setSelectedProposals] = useState<string[]>(
    currentFilters.proposals ?? [],
  );
  const [selectedHiringType, setSelectedHiringType] = useState<"SINGLE" | "MULTIPLE" | null>(
    currentFilters.hiringType ?? null,
  );
  const [selectedTime, setSelectedTime] = useState<string | null>(
    currentFilters.time ?? null,
  );

  // Accordion sections
  const [openSections, setOpenSections] = useState({
    hiringType: true,
    proposals: true,
    budget: true,
    datePosted: true,
    category: true,
  });

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  // Sync when modal opens
  useEffect(() => {
    if (open) {
      setSelectedCategory(currentFilters.category ?? null);
      setSelectedBudget(currentFilters.budget ?? null);
      setSelectedProposals(currentFilters.proposals ?? []);
      setSelectedHiringType(currentFilters.hiringType ?? null);
      setSelectedTime(currentFilters.time ?? null);
    }
  }, [open, currentFilters]);

  const toggleProposal = (id: string) => {
    setSelectedProposals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleClearAll = () => {
    setSelectedCategory(null);
    setSelectedBudget(null);
    setSelectedProposals([]);
    setSelectedHiringType(null);
    setSelectedTime(null);
  };

  // Build active chips (shown at the top, matching the screenshot with text and checkmark)
  const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];

  for (const propId of selectedProposals) {
    const found = PROPOSAL_DEFS.find((p) => p.id === propId);
    chips.push({
      id: `prop-${propId}`,
      label: found ? t(found.key) : propId,
      onRemove: () => toggleProposal(propId),
    });
  }

  if (selectedHiringType) {
    chips.push({
      id: `hiring-${selectedHiringType}`,
      label:
        selectedHiringType === "SINGLE"
          ? t("modal.hiringTypeSingle")
          : t("modal.hiringTypeMultiple"),
      onRemove: () => setSelectedHiringType(null),
    });
  }

  if (selectedBudget) {
    const found = BUDGET_DEFS.find((b) => b.id === selectedBudget);
    chips.push({
      id: `budget-${selectedBudget}`,
      label: found ? t(found.key) : selectedBudget,
      onRemove: () => setSelectedBudget(null),
    });
  }

  if (selectedTime) {
    const found = TIME_DEFS.find((t) => t.id === selectedTime);
    chips.push({
      id: `time-${selectedTime}`,
      label: found ? t(found.key) : selectedTime,
      onRemove: () => setSelectedTime(null),
    });
  }

  if (selectedCategory) {
    const found = categories.find((c) => c.slug === selectedCategory);
    chips.push({
      id: `cat-${selectedCategory}`,
      label: found ? found.name : selectedCategory,
      onRemove: () => setSelectedCategory(null),
    });
  }

  const activeCount = chips.length;

  const handleApply = () => {
    onApply({
      category: selectedCategory,
      budget: selectedBudget,
      budgetType: null,
      proposals: selectedProposals.length > 0 ? selectedProposals : null,
      verified: null,
      hiringType: selectedHiringType,
      time: selectedTime,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-xl flex-col overflow-hidden rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-0 font-sans shadow-2xl dark:border-white/12 dark:bg-[#121416]">
        {/* Header */}
        <DialogHeader className="border-b border-[#090a0c]/12 p-6 pb-4 dark:border-white/10">
          <div className="flex items-start justify-between">
            <div className="space-y-1 text-left">
              <DialogTitle className="text-xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
                {t("modal.title")}
              </DialogTitle>
              <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("modal.subtitle")}
              </p>
            </div>
          </div>

          {/* Active Chips Row */}
          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3">
              {chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3 py-1 font-mono text-[11px] font-medium text-[#090a0c] transition-colors hover:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:border-[#388efa]"
                  title={t("modal.clickToRemove")}
                >
                  <span>{chip.label}</span>
                  <Check className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
                </button>
              ))}
            </div>
          )}
        </DialogHeader>

        {/* Scrollable Filter Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-4">
          {/* Section 1: Hiring Type (Real schema field) */}
          <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
            <button
              type="button"
              onClick={() => toggleSection("hiringType")}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
            >
              <span>{t("modal.hiringType")}</span>
              {openSections.hiringType ? (
                <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              ) : (
                <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              )}
            </button>

            {openSections.hiringType && (
              <div className="mt-3.5 space-y-2.5">
                <label className="flex cursor-pointer items-center gap-3 text-xs text-[#4b5563] hover:text-[#090a0c] dark:text-[#c7ccd2] dark:hover:text-[#f0f2f5]">
                  <Checkbox
                    checked={selectedHiringType === "SINGLE"}
                    onCheckedChange={(checked) =>
                      setSelectedHiringType(checked ? "SINGLE" : null)
                    }
                  />
                  <span>{t("modal.hiringTypeSingle")}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-3 text-xs text-[#4b5563] hover:text-[#090a0c] dark:text-[#c7ccd2] dark:hover:text-[#f0f2f5]">
                  <Checkbox
                    checked={selectedHiringType === "MULTIPLE"}
                    onCheckedChange={(checked) =>
                      setSelectedHiringType(checked ? "MULTIPLE" : null)
                    }
                  />
                  <span>{t("modal.hiringTypeMultiple")}</span>
                </label>
              </div>
            )}
          </div>

          {/* Section 2: Number of proposals */}
          <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
            <button
              type="button"
              onClick={() => toggleSection("proposals")}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
            >
              <span>{t("modal.proposals")}</span>
              {openSections.proposals ? (
                <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              ) : (
                <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              )}
            </button>

            {openSections.proposals && (
              <div className="mt-3.5 space-y-2.5">
                {PROPOSAL_DEFS.map((item) => {
                  const isChecked = selectedProposals.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className="flex cursor-pointer items-center gap-3 text-xs text-[#4b5563] hover:text-[#090a0c] dark:text-[#c7ccd2] dark:hover:text-[#f0f2f5]"
                    >
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={() => toggleProposal(item.id)}
                      />
                      <span>{t(item.key)}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 3: Budget Range */}
          <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
            <button
              type="button"
              onClick={() => toggleSection("budget")}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
            >
              <span>{t("modal.budgetRange")}</span>
              {openSections.budget ? (
                <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              ) : (
                <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              )}
            </button>

            {openSections.budget && (
              <div className="mt-3.5 space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BUDGET_DEFS.map((item) => {
                    const isChecked = selectedBudget === item.id;
                    return (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2.5 text-xs text-[#4b5563] hover:text-[#090a0c] dark:text-[#c7ccd2] dark:hover:text-[#f0f2f5]"
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(checked) =>
                            setSelectedBudget(checked ? item.id : null)
                          }
                        />
                        <span>{t(item.key)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Date Posted */}
          <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
            <button
              type="button"
              onClick={() => toggleSection("datePosted")}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
            >
              <span>{t("modal.datePosted")}</span>
              {openSections.datePosted ? (
                <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              ) : (
                <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
              )}
            </button>

            {openSections.datePosted && (
              <div className="mt-3.5 grid grid-cols-2 gap-2">
                {TIME_DEFS.map((item) => {
                  const isChecked = selectedTime === item.id;
                  return (
                    <label
                      key={item.id}
                      className="flex cursor-pointer items-center gap-2.5 text-xs text-[#4b5563] hover:text-[#090a0c] dark:text-[#c7ccd2] dark:hover:text-[#f0f2f5]"
                    >
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={(checked) =>
                          setSelectedTime(checked ? item.id : null)
                        }
                      />
                      <span>{t(item.key)}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 6: Category (Real categories from DB) */}
          {categories.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => toggleSection("category")}
                className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
              >
                <span>{t("modal.category", { count: categories.length })}</span>
                {openSections.category ? (
                  <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
                ) : (
                  <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
                )}
              </button>

              {openSections.category && (
                <div className="mt-3.5 max-h-48 space-y-2 overflow-y-auto pr-2">
                  {categories.map((cat) => {
                    const isChecked = selectedCategory === cat.slug;
                    return (
                      <label
                        key={cat.id}
                        className="flex cursor-pointer items-center gap-2.5 text-xs text-[#4b5563] hover:text-[#090a0c] dark:text-[#c7ccd2] dark:hover:text-[#f0f2f5]"
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(checked) =>
                            setSelectedCategory(checked ? cat.slug : null)
                          }
                        />
                        <span>{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between border-t border-[#090a0c]/12 bg-[#f4f5f7] px-6 py-4 dark:border-white/10 dark:bg-[#1a1d21]">
          <button
            type="button"
            onClick={handleClearAll}
            className="cursor-pointer font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#686c72] transition-colors hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
          >
            {t("modal.clear")}
          </button>

          <button
            type="button"
            onClick={handleApply}
            className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] transition-colors hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            {activeCount > 0
              ? t("modal.applyWithCount", { count: activeCount })
              : t("modal.apply")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
