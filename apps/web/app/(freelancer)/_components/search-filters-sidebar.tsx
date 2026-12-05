"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Search,
  X,
} from "@/components/icons";
import jobApiRequest from "@/apiRequests/job";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import type { JobCategoryBrowseItemType } from "@shared/types";

export type SearchFilterValues = {
  category?: string;
  budget?: string;
  budgetMin?: string;
  budgetMax?: string;
  time?: string;
  hiringType?: string;
  skill?: string;
};

type SearchFiltersSidebarProps = {
  categories: JobCategoryBrowseItemType[];
  selectedCategory?: string;
  selectedBudget?: string;
  selectedBudgetMin?: string;
  selectedBudgetMax?: string;
  selectedTime?: string;
  selectedHiringType?: string;
  selectedSkill?: string;
  onFilterChange: (key: string, value: string | null) => void;
  onFiltersChange?: (
    updates: Record<string, string | number | null | undefined>,
  ) => void;
  onClearFilters: () => void;
};

export function SearchFiltersSidebar({
  categories = [],
  selectedCategory = "all",
  selectedBudget = "all",
  selectedBudgetMin = "",
  selectedBudgetMax = "",
  selectedTime = "all",
  selectedHiringType = "all",
  selectedSkill = "",
  onFilterChange,
  onFiltersChange,
  onClearFilters,
}: SearchFiltersSidebarProps) {
  const t = useTranslations("findWork");

  const applyUpdates = (
    updates: Record<string, string | number | null | undefined>,
  ) => {
    if (onFiltersChange) {
      onFiltersChange(updates);
    } else {
      for (const [key, value] of Object.entries(updates)) {
        onFilterChange(
          key,
          value === null || value === undefined ? null : String(value),
        );
      }
    }
  };

  const BUDGET_PRESETS = [
    { key: "under-500", label: t("modal.under500") },
    { key: "500-1000", label: t("modal.500to1000") },
    { key: "1000-5000", label: t("modal.1000to5000") },
    { key: "5000-plus", label: t("modal.over5000") },
  ];

  const TIME_OPTIONS = [
    { key: "all", label: t("sidebar.allDates") },
    { key: "today", label: t("modal.today") },
    { key: "last-3-days", label: t("modal.last3Days") },
    { key: "last-7-days", label: t("modal.last7Days") },
    { key: "last-30-days", label: t("modal.last30Days") },
  ];

  const HIRING_TYPES = [
    { key: "all", label: t("sidebar.allHiringTypes") },
    { key: "SINGLE", label: t("modal.hiringTypeSingle") },
    { key: "MULTIPLE", label: t("modal.hiringTypeMultiple") },
  ];

  const [openSections, setOpenSections] = useState({
    category: true,
    budget: true,
    hiringType: true,
    time: true,
    skill: true,
  });

  // Custom budget inputs
  const [minInput, setMinInput] = useState(selectedBudgetMin);
  const [maxInput, setMaxInput] = useState(selectedBudgetMax);

  // Category Popover / Dropdown state
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const categoryContainerRef = useRef<HTMLDivElement>(null);

  // Skill Searchable Multi-select state
  const [isSkillMenuOpen, setIsSkillMenuOpen] = useState(false);
  const [skillSearchText, setSkillSearchText] = useState("");
  const [skillOptions, setSkillOptions] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [isSearchingSkills, setIsSearchingSkills] = useState(false);
  const skillContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMinInput(selectedBudgetMin);
  }, [selectedBudgetMin]);

  useEffect(() => {
    setMaxInput(selectedBudgetMax);
  }, [selectedBudgetMax]);

  // Optimistic category slugs to update checkboxes immediately without waiting for server navigation
  const [optimisticCategorySlugs, setOptimisticCategorySlugs] = useState<string[]>(
    () =>
      (selectedCategory || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && s !== "all"),
  );

  useEffect(() => {
    setOptimisticCategorySlugs(
      (selectedCategory || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && s !== "all"),
    );
  }, [selectedCategory]);

  // Parse active skills
  const selectedSkills = (selectedSkill || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // Outside click listener for Category popover
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        categoryContainerRef.current &&
        !categoryContainerRef.current.contains(event.target as Node)
      ) {
        setIsCategoryOpen(false);
      }
    };
    if (isCategoryOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isCategoryOpen]);

  // Outside click listener for Skill dropdown
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        skillContainerRef.current &&
        !skillContainerRef.current.contains(event.target as Node)
      ) {
        setIsSkillMenuOpen(false);
      }
    };
    if (isSkillMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isSkillMenuOpen]);

  // Search skills with debounce
  useEffect(() => {
    if (!isSkillMenuOpen) return;
    const search = skillSearchText.trim();
    let cancelled = false;
    const timeoutId = window.setTimeout(async () => {
      setIsSearchingSkills(true);
      try {
        const res = await jobApiRequest.searchSkills(search);
        if (!cancelled && res.success && Array.isArray(res.data)) {
          setSkillOptions(res.data);
        }
      } catch {
        if (!cancelled) setSkillOptions([]);
      } finally {
        if (!cancelled) setIsSearchingSkills(false);
      }
    }, search ? 200 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [skillSearchText, isSkillMenuOpen]);

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleApplyCustomBudget = () => {
    const rawMin = minInput.trim();
    const rawMax = maxInput.trim();
    let minNum = rawMin ? Number(rawMin) : undefined;
    let maxNum = rawMax ? Number(rawMax) : undefined;

    if (minNum !== undefined && maxNum !== undefined && minNum > maxNum) {
      const temp = minNum;
      minNum = maxNum;
      maxNum = temp;
      setMinInput(String(minNum));
      setMaxInput(String(maxNum));
    }

    applyUpdates({
      budget: null,
      budgetMin: minNum !== undefined && Number.isFinite(minNum) ? String(minNum) : null,
      budgetMax: maxNum !== undefined && Number.isFinite(maxNum) ? String(maxNum) : null,
    });
  };

  const toggleCategory = (slug: string) => {
    setOptimisticCategorySlugs((prev) => {
      const isChecked = prev.includes(slug);
      const next = isChecked
        ? prev.filter((s) => s !== slug)
        : [...prev, slug];
      applyUpdates({ category: next.length > 0 ? next.join(",") : null });
      return next;
    });
  };

  const handleSelectAllCategories = () => {
    setOptimisticCategorySlugs([]);
    applyUpdates({ category: null });
  };

  const handleClearAllFilters = () => {
    setOptimisticCategorySlugs([]);
    setMinInput("");
    setMaxInput("");
    onClearFilters();
  };

  const handleAddSkill = (skillName: string) => {
    const trimmed = skillName.trim();
    if (!trimmed) return;
    if (!selectedSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      const next = [...selectedSkills, trimmed];
      applyUpdates({ skill: next.join(",") });
    }
    setSkillSearchText("");
  };

  const handleRemoveSkill = (skillName: string) => {
    const next = selectedSkills.filter(
      (s) => s.toLowerCase() !== skillName.toLowerCase(),
    );
    applyUpdates({ skill: next.length > 0 ? next.join(",") : null });
  };

  const filteredCategories = categories.filter((cat) =>
    cat.name.toLowerCase().includes(categorySearch.trim().toLowerCase()),
  );

  const hasActiveFilters = Boolean(
    optimisticCategorySlugs.length > 0 ||
      (selectedBudget && selectedBudget !== "all") ||
      selectedBudgetMin ||
      selectedBudgetMax ||
      (selectedTime && selectedTime !== "all") ||
      (selectedHiringType && selectedHiringType !== "all") ||
      selectedSkills.length > 0,
  );

  return (
    <aside className="w-full shrink-0 space-y-5 border border-[#090a0c]/12 bg-[#ffffff] p-5 font-sans text-sm dark:border-white/10 dark:bg-[#121416] lg:w-72">
      {/* Header with Clear Action */}
      <div className="flex items-center justify-between border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
          {t("sidebar.title")}
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#0069d3] hover:underline dark:text-[#388efa]"
          >
            <RotateCcw className="size-3" />
            <span>{t("sidebar.clearFilters")}</span>
          </button>
        )}
      </div>

      {/* 1. Category Filter (Popover / Dropdown with Search & Checkbox) */}
      <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
        <button
          type="button"
          onClick={() => toggleSection("category")}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
        >
          <span>{t("sidebar.category")}</span>
          {openSections.category ? (
            <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          ) : (
            <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          )}
        </button>

        {openSections.category && (
          <div ref={categoryContainerRef} className="relative mt-3">
            {/* Popover / Dropdown Trigger */}
            <button
              type="button"
              onClick={() => setIsCategoryOpen((prev) => !prev)}
              aria-expanded={isCategoryOpen}
              className="flex w-full cursor-pointer items-center justify-between rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3 py-2 text-xs font-medium text-[#090a0c] transition-colors hover:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:border-[#388efa]"
            >
              <span className="truncate pr-2">
                {optimisticCategorySlugs.length === 0
                  ? t("sidebar.allCategories")
                  : optimisticCategorySlugs.length === 1
                    ? (categories.find(
                        (c) => c.slug === optimisticCategorySlugs[0],
                      )?.name ?? optimisticCategorySlugs[0])
                    : t("sidebar.categoriesSelected", {
                        count: optimisticCategorySlugs.length,
                      })}
              </span>
              <ChevronDown
                className={`size-4 shrink-0 text-[#686c72] transition-transform duration-200 dark:text-[#9a9fa5] ${
                  isCategoryOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {/* Popover Content */}
            {isCategoryOpen && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 space-y-2 rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-2.5 shadow-lg dark:border-white/12 dark:bg-[#121416]">
                {/* Search box inside popover */}
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                  <input
                    type="text"
                    placeholder={t("sidebar.searchCategory")}
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="w-full rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] py-1.5 pl-8 pr-7 text-xs text-[#090a0c] placeholder:text-[#686c72] outline-none focus:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5] dark:focus:border-[#388efa]"
                    autoFocus
                  />
                  {categorySearch && (
                    <button
                      type="button"
                      onClick={() => setCategorySearch("")}
                      className="absolute right-2 cursor-pointer text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>

                {/* List with Checkboxes */}
                <div className="max-h-56 space-y-0.5 overflow-y-auto pr-1 text-xs">
                  {/* All Categories Option */}
                  <label className="flex cursor-pointer items-center gap-2 rounded-none px-2 py-1.5 transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]">
                    <Checkbox
                      checked={optimisticCategorySlugs.length === 0}
                      onCheckedChange={handleSelectAllCategories}
                    />
                    <span className="font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                      {t("sidebar.allCategories")}
                    </span>
                  </label>

                  {filteredCategories.length === 0 ? (
                    <p className="px-2 py-3 text-center text-xs text-[#686c72] dark:text-[#9a9fa5]">
                      {t("sidebar.noCategoriesFound")}
                    </p>
                  ) : (
                    filteredCategories.map((cat) => {
                      const isChecked = optimisticCategorySlugs.includes(
                        cat.slug,
                      );
                      return (
                        <label
                          key={cat.id}
                          className="flex cursor-pointer items-center gap-2 rounded-none px-2 py-1.5 transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() => toggleCategory(cat.slug)}
                          />
                          <span className="truncate text-[#090a0c] dark:text-[#f0f2f5]">
                            {cat.name}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Selected category chips */}
            {optimisticCategorySlugs.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {optimisticCategorySlugs.map((slug) => {
                  const cat = categories.find((c) => c.slug === slug);
                  return (
                    <span
                      key={slug}
                      className="inline-flex items-center gap-1 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                    >
                      <span className="max-w-[140px] truncate">
                        {cat?.name ?? slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCategory(slug)}
                        className="cursor-pointer transition-opacity hover:opacity-70"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Budget Filter (Fixed-Price) */}
      <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
        <button
          type="button"
          onClick={() => toggleSection("budget")}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
        >
          <span>{t("sidebar.budget")}</span>
          {openSections.budget ? (
            <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          ) : (
            <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          )}
        </button>

        {openSections.budget && (
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="space-y-2">
              {BUDGET_PRESETS.map((preset) => {
                const isSelected = selectedBudget === preset.key;
                return (
                  <label
                    key={preset.key}
                    className="flex cursor-pointer items-center gap-2 text-[#4b5563] transition-colors hover:text-[#0069d3] dark:text-[#c7ccd2] dark:hover:text-[#388efa]"
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => {
                        if (isSelected) {
                          applyUpdates({ budget: null });
                        } else {
                          applyUpdates({
                            budget: preset.key,
                            budgetMin: null,
                            budgetMax: null,
                          });
                          setMinInput("");
                          setMaxInput("");
                        }
                      }}
                    />
                    <span>{preset.label}</span>
                  </label>
                );
              })}
            </div>

            {/* Custom Range Inputs */}
            <div className="border-t border-[#090a0c]/10 pt-2.5 dark:border-white/10">
              <span className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                {t("sidebar.customBudget")}
              </span>
              <div className="flex items-center gap-2">
                <div className="flex flex-1 items-center rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-1.5 text-xs transition-colors focus-within:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:focus-within:border-[#388efa]">
                  <span className="mr-1 font-mono text-[#686c72] dark:text-[#9a9fa5]">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={t("sidebar.min")}
                    value={minInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      let val = e.target.value.replace(/[^\d.]/g, "");
                      if (/^0\d/.test(val)) {
                        val = val.replace(/^0+/, "");
                        if (val === "") val = "0";
                      }
                      setMinInput(val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleApplyCustomBudget();
                      }
                    }}
                    className="w-full bg-transparent font-mono tabular-nums text-[#090a0c] placeholder:text-[#686c72] outline-none dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]"
                  />
                </div>
                <span className="text-xs text-[#686c72] dark:text-[#9a9fa5]">–</span>
                <div className="flex flex-1 items-center rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-1.5 text-xs transition-colors focus-within:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:focus-within:border-[#388efa]">
                  <span className="mr-1 font-mono text-[#686c72] dark:text-[#9a9fa5]">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={t("sidebar.max")}
                    value={maxInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      let val = e.target.value.replace(/[^\d.]/g, "");
                      if (/^0\d/.test(val)) {
                        val = val.replace(/^0+/, "");
                        if (val === "") val = "0";
                      }
                      setMaxInput(val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleApplyCustomBudget();
                      }
                    }}
                    className="w-full bg-transparent font-mono tabular-nums text-[#090a0c] placeholder:text-[#686c72] outline-none dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Hiring Type Filter */}
      <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
        <button
          type="button"
          onClick={() => toggleSection("hiringType")}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
        >
          <span>{t("sidebar.hiringType")}</span>
          {openSections.hiringType ? (
            <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          ) : (
            <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          )}
        </button>

        {openSections.hiringType && (
          <div className="mt-3 space-y-2 text-xs">
            {HIRING_TYPES.map((type) => {
              const isSelected = (selectedHiringType || "all") === type.key;
              return (
                <label
                  key={type.key}
                  className="flex cursor-pointer items-center gap-2 text-[#4b5563] transition-colors hover:text-[#0069d3] dark:text-[#c7ccd2] dark:hover:text-[#388efa]"
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => {
                      applyUpdates({
                        hiringType: type.key === "all" ? null : type.key,
                      });
                    }}
                  />
                  <span>{type.label}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Date Posted (Time Range) */}
      <div className="border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
        <button
          type="button"
          onClick={() => toggleSection("time")}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
        >
          <span>{t("sidebar.datePosted")}</span>
          {openSections.time ? (
            <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          ) : (
            <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          )}
        </button>

        {openSections.time && (
          <div className="mt-3 space-y-2 text-xs">
            {TIME_OPTIONS.map((opt) => {
              const isSelected = (selectedTime || "all") === opt.key;
              return (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center gap-2 text-[#4b5563] transition-colors hover:text-[#0069d3] dark:text-[#c7ccd2] dark:hover:text-[#388efa]"
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => {
                      applyUpdates({
                        time: opt.key === "all" ? null : opt.key,
                      });
                    }}
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Skill Filter (Searchable Multi-select) */}
      <div className="pb-1">
        <button
          type="button"
          onClick={() => toggleSection("skill")}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:text-[#388efa]"
        >
          <span>{t("sidebar.skills")}</span>
          {openSections.skill ? (
            <ChevronUp className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          ) : (
            <ChevronDown className="size-4 text-[#686c72] dark:text-[#9a9fa5]" />
          )}
        </button>

        {openSections.skill && (
          <div ref={skillContainerRef} className="relative mt-3 space-y-2">
            {/* Search Input for skills */}
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
              <input
                type="text"
                placeholder={t("sidebar.skillPlaceholder")}
                value={skillSearchText}
                onFocus={() => setIsSkillMenuOpen(true)}
                onChange={(e) => {
                  setSkillSearchText(e.target.value);
                  setIsSkillMenuOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const trimmed = skillSearchText.trim();
                    if (trimmed) {
                      handleAddSkill(trimmed);
                    }
                  }
                }}
                className="w-full rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] py-2 pl-9 pr-8 text-xs text-[#090a0c] placeholder:text-[#686c72] outline-none transition-colors focus:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5] dark:focus:border-[#388efa]"
              />
              {isSearchingSkills ? (
                <Loader2 className="absolute right-2.5 size-3.5 animate-spin text-[#686c72] dark:text-[#9a9fa5]" />
              ) : skillSearchText ? (
                <button
                  type="button"
                  onClick={() => setSkillSearchText("")}
                  className="absolute right-2.5 cursor-pointer text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            {/* Dropdown menu with search results & checkboxes */}
            {isSkillMenuOpen && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 space-y-0.5 overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-2 text-xs shadow-lg dark:border-white/12 dark:bg-[#121416]">
                {/* Option to add custom skill if typed and not exactly matching */}
                {skillSearchText.trim() &&
                  !skillOptions.some(
                    (s) =>
                      s.name.toLowerCase() ===
                      skillSearchText.trim().toLowerCase(),
                  ) && (
                    <button
                      type="button"
                      onClick={() => handleAddSkill(skillSearchText.trim())}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-none px-2.5 py-1.5 text-left text-xs font-medium text-[#0069d3] transition-colors hover:bg-[#f4f5f7] dark:text-[#388efa] dark:hover:bg-[#1a1d21]"
                    >
                      <span className="font-bold">+</span>
                      <span className="truncate">
                        {t("sidebar.addCustomSkill", {
                          name: skillSearchText.trim(),
                        })}
                      </span>
                    </button>
                  )}

                {skillOptions.length === 0 && !isSearchingSkills ? (
                  <p className="px-2 py-3 text-center text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    {t("sidebar.noSkillsFound")}
                  </p>
                ) : (
                  skillOptions.map((opt) => {
                    const isChecked = selectedSkills.some(
                      (s) => s.toLowerCase() === opt.name.toLowerCase(),
                    );
                    return (
                      <label
                        key={opt.id}
                        className="flex cursor-pointer items-center gap-2 rounded-none px-2 py-1.5 transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              handleAddSkill(opt.name);
                            } else {
                              handleRemoveSkill(opt.name);
                            }
                          }}
                        />
                        <span className="truncate text-[#090a0c] dark:text-[#f0f2f5]">
                          {opt.name}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            )}

            {/* Selected skill chips */}
            {selectedSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedSkills.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/10 dark:text-[#388efa]"
                  >
                    <span className="max-w-[120px] truncate">{sk}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(sk)}
                      className="cursor-pointer transition-opacity hover:opacity-70"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                {selectedSkills.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      applyUpdates({ skill: null });
                    }}
                    className="cursor-pointer px-1 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] hover:text-[#e7000b] dark:text-[#9a9fa5]"
                  >
                    {t("clearSearch")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
