"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe,
  Layers,
  Megaphone,
  Palette,
  PenTool,
  Shield,
  Smartphone,
  Video,
  type LucideIcon,
} from "lucide-react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SearchX,
  X,
} from "@/components/icons";

import { Button } from "@repo/ui/components/shadcn/button";
import type { JobCategoryBrowseItemType } from "@shared/types";
import { CategoryGridSkeleton } from "../../../_components/freelancer-browse-skeletons";
import "@/app/components/home-landing.css";

type CategoryListContentProps = {
  initialCategories: JobCategoryBrowseItemType[];
  popularCategories?: JobCategoryBrowseItemType[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  initialSearch?: string;
};

function getCategoryIcon(name: string, slug: string): LucideIcon {
  const key = `${name} ${slug}`.toLowerCase();
  if (/ui|ux|design|graphic|brand|figma|illustr/.test(key)) return Palette;
  if (/mobile|ios|android|flutter|react-native|app/.test(key)) return Smartphone;
  if (/ai|machine|ml|llm|deep|nlp|vision|bot/.test(key)) return Cpu;
  if (/data|analy|bi|science|stat|excel/.test(key)) return BarChart3;
  if (/database|sql|postgres|mongo|dba/.test(key)) return Database;
  if (/cloud|devops|infra|aws|docker|k8s|system/.test(key)) return Cloud;
  if (/security|cyber|audit|pentest/.test(key)) return Shield;
  if (/web|frontend|backend|fullstack|software|dev|code|program|engineer/.test(key))
    return Code2;
  if (/market|seo|ads|growth|social|sales/.test(key)) return Megaphone;
  if (/writ|content|copy|blog|translat|edit/.test(key)) return PenTool;
  if (/video|audio|motion|3d|anim|photo|media/.test(key)) return Video;
  if (/network|global|consult|support|admin/.test(key)) return Globe;
  if (/product|project|manage|agile/.test(key)) return Layers;
  return Briefcase;
}

/** UC-46.06 — danh sách danh mục công việc đang hoạt động (chỉ đọc). */
export function CategoryListContent({
  initialCategories,
  popularCategories = [],
  initialPagination,
  initialSearch = "",
}: CategoryListContentProps) {
  const router = useRouter();
  const t = useTranslations("jobCategories");
  const tCommon = useTranslations("common");
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(initialSearch);

  const basePath = "/freelancer/categories";
  const categories = initialCategories ?? [];
  const pagination = initialPagination;
  const showPopularSection =
    !initialSearch && pagination.page === 1 && popularCategories.length > 0;

  useEffect(() => {
    setSearchInput(initialSearch);
  }, [initialSearch]);

  const pushWithParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams();
    if (initialSearch) params.set("search", initialSearch);
    if (pagination.page > 1) params.set("page", String(pagination.page));

    for (const [name, value] of Object.entries(updates)) {
      if (value === null || value === "") params.delete(name);
      else params.set(name, value);
    }

    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${basePath}?${query}` : basePath);
    });
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    pushWithParams({ search: searchInput.trim() || null, page: null });
  };

  const goToPage = (page: number) => {
    pushWithParams({ page: page > 1 ? String(page) : null });
  };

  return (
    <div className="frevia-landing flex flex-1 flex-col bg-[var(--lp-bg)] pb-20 font-sans text-[var(--lp-fg)]">
      {/* ── 01. Editorial Header & Search Band ── */}
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-bg)]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <span className="v-chip v-chip--active">
            <span className="v-chip__dot" />
            {t("heroEyebrow")}
          </span>

          <h1 className="display-head mt-3 text-3xl sm:text-4xl">
            {t("heroTitle")}
          </h1>

          <p className="mt-2.5 max-w-2xl text-xs leading-relaxed text-[var(--lp-fg-muted)] sm:text-sm">
            {t("listSubtitle")}
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="mt-6 max-w-2xl">
            <div className="flex flex-col gap-2 border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-2 sm:flex-row sm:items-center">
              <div className="relative flex flex-1 items-center">
                <Search className="pointer-events-none absolute left-3 size-4 text-[var(--lp-fg-muted)]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className="h-10 w-full rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] pr-8 pl-9 text-xs text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-muted)] focus:border-[var(--lp-accent)] focus:outline-none sm:text-sm"
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      pushWithParams({ search: null, page: null });
                    }}
                    className="absolute right-2.5 flex size-5 cursor-pointer items-center justify-center text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-fg)]"
                    title={t("clearSearch")}
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </div>

              <button
                type="submit"
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-none border border-[var(--lp-accent)] bg-[var(--lp-accent)] px-5 font-mono text-xs uppercase tracking-[0.08em] text-white transition-colors hover:bg-[var(--lp-hero-cta-hover)]"
              >
                <span>{t("searchButton")}</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-8 sm:px-8 lg:px-10">
        {/* ── 02. Popular Categories ── */}
        {showPopularSection && (
          <section>
            <div className="flex flex-col justify-between gap-2 border-b border-[var(--lp-ring)] pb-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-xl font-medium tracking-[-0.02em] text-[var(--lp-fg)] sm:text-2xl">
                  {t("popularTitle")}
                </h2>
                <p className="mt-1 text-xs text-[var(--lp-fg-muted)] sm:text-sm">
                  {t("popularSubtitle")}
                </p>
              </div>
              <span className="mono-label tabular-nums">
                {t("listCount", { count: popularCategories.length })}
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {popularCategories.map((jobCategory) => {
                const CategoryIcon = getCategoryIcon(
                  jobCategory.name,
                  jobCategory.slug,
                );
                return (
                  <Link
                    key={jobCategory.id}
                    href={`${basePath}/${jobCategory.slug}`}
                    className="group flex h-full flex-col justify-between rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 transition-colors duration-150 hover:border-[var(--lp-accent)] hover:bg-[var(--lp-bg)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex size-10 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg)] transition-colors group-hover:border-[var(--lp-accent)] group-hover:bg-[var(--lp-accent-glow)] group-hover:text-[var(--lp-accent)]">
                          <CategoryIcon className="size-4.5" />
                        </span>
                        <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2.5 py-1 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                          {t("jobsCount", { count: jobCategory.jobCount })}
                        </span>
                      </div>

                      <h3 className="mt-5 line-clamp-1 text-lg font-medium tracking-[-0.02em] text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)]">
                        {jobCategory.name}
                      </h3>

                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--lp-fg-muted)] sm:text-sm">
                        {jobCategory.description || t("noDescription")}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[var(--lp-ring)] pt-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--lp-fg-sub)] transition-colors group-hover:text-[var(--lp-accent)]">
                      <span>{t("viewCategory")}</span>
                      <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* ── 03. All Categories ── */}
        <section className={showPopularSection ? "mt-12" : "mt-2"}>
          <div className="flex flex-col justify-between gap-2 border-b border-[var(--lp-ring)] pb-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-medium tracking-[-0.02em] text-[var(--lp-fg)] sm:text-2xl">
                {t("listTitle")}
              </h2>
              <p className="mt-1 text-xs text-[var(--lp-fg-muted)] sm:text-sm">
                {t("sectionSubtitle")}
              </p>
            </div>

            <span className="mono-label tabular-nums">
              {t("listCount", { count: pagination.total })}
            </span>
          </div>

          <div className="mt-5">
            {isPending ? (
              <CategoryGridSkeleton />
            ) : categories.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center font-sans">
                <div className="mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
                  <SearchX className="size-5" />
                </div>
                <p className="text-base font-medium text-[var(--lp-fg)]">
                  {t("emptyTitle")}
                </p>
                <p className="mx-auto mt-1.5 max-w-xs text-xs text-[var(--lp-fg-muted)]">
                  {t("emptyDescription")}
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((jobCategory) => {
                  const CategoryIcon = getCategoryIcon(
                    jobCategory.name,
                    jobCategory.slug,
                  );
                  return (
                    <Link
                      key={jobCategory.id}
                      href={`${basePath}/${jobCategory.slug}`}
                      className="group flex items-center justify-between gap-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-4 transition-colors duration-150 hover:border-[var(--lp-accent)] hover:bg-[var(--lp-bg)] sm:p-5"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg-muted)] transition-colors group-hover:border-[var(--lp-accent)] group-hover:bg-[var(--lp-accent-glow)] group-hover:text-[var(--lp-accent)]">
                          <CategoryIcon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-medium text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)] sm:text-base">
                            {jobCategory.name}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                            {t("jobsCount", { count: jobCategory.jobCount })}
                          </p>
                        </div>
                      </div>

                      <ArrowUpRight className="size-4 shrink-0 text-[var(--lp-fg-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--lp-accent)]" />
                    </Link>
                  );
                })}
              </div>
            )}

            {!isPending && pagination.totalPages > 1 ? (
              <div className="mt-8 flex items-center justify-between border-t border-[var(--lp-ring)] pt-4 font-sans">
                <p className="font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
                  {tCommon("pageOf", {
                    page: pagination.page,
                    totalPages: pagination.totalPages,
                  })}
                </p>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                    disabled={pagination.page <= 1}
                    onClick={() => goToPage(pagination.page - 1)}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => goToPage(pagination.page + 1)}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
