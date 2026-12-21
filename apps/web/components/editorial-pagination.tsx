"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";

export type EditorialPaginationProps = {
  currentPage: number;
  totalPages: number;
  totalResults: number;
  pageSize: number;
  onPageChange?: (page: number) => void;
  pageHrefTemplate?: string;
  onPageSizeChange?: (pageSize: number) => void;
  isLoading?: boolean;
  className?: string;
};

/**
 * Tạo danh sách các số trang kèm dấu ... (Ellipsis)
 */
function getPaginationItems(
  currentPage: number,
  totalPages: number,
): Array<number | "..."> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }

  if (currentPage >= totalPages - 3) {
    return [
      1,
      "...",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [
    1,
    "...",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "...",
    totalPages,
  ];
}

function buildPageHref(template: string, page: number): string {
  return template.replace("{page}", String(page));
}

const NAV_BUTTON_CLASS =
  "h-8 cursor-pointer gap-1 rounded-none border-[#090a0c]/12 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[#090a0c] shadow-none hover:border-[#0069d3] hover:bg-[#f4f5f7] hover:text-[#0069d3] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/12 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]";

export function EditorialPagination({
  currentPage,
  totalPages,
  totalResults,
  pageSize,
  onPageChange,
  pageHrefTemplate,
  onPageSizeChange,
  isLoading = false,
  className,
}: EditorialPaginationProps) {
  const t = useTranslations("findWork");

  const canTogglePageSize = Boolean(onPageSizeChange) && totalResults > 10;
  if (totalResults === 0 || (totalPages <= 1 && !canTogglePageSize)) {
    return null;
  }

  const safeCurrentPage = Math.max(1, Math.min(currentPage, Math.max(1, totalPages)));
  const from = Math.min((safeCurrentPage - 1) * pageSize + 1, totalResults);
  const to = Math.min(safeCurrentPage * pageSize, totalResults);
  const paginationItems = getPaginationItems(safeCurrentPage, totalPages);
  const useLinks = Boolean(pageHrefTemplate) && !onPageChange;
  const isFirstPage = safeCurrentPage <= 1;
  const isLastPage = safeCurrentPage >= totalPages;

  return (
    <nav
      aria-label="Pagination"
      className={[
        "mt-8 flex flex-col justify-between gap-4 border-t border-[#090a0c]/12 pt-6 font-sans text-xs sm:flex-row sm:items-center dark:border-white/10",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* 1. Result Count */}
      <div className="flex items-center font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
        <span>{t("paginationShowing", { from, to, total: totalResults })}</span>
      </div>

      {/* 2. Controls: Page size + Page buttons */}
      <div className="flex flex-wrap items-center gap-3 self-center sm:self-auto">
        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("paginationPerPage")}
            </span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => onPageSizeChange(Number(val))}
              disabled={isLoading}
            >
              <SelectTrigger className="h-8 w-[76px] cursor-pointer rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-3 font-mono text-xs font-medium text-[#090a0c] shadow-none dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1 shadow-none dark:border-white/12 dark:bg-[#121416]">
                <SelectItem
                  value="10"
                  className="cursor-pointer rounded-none font-mono text-xs"
                >
                  10
                </SelectItem>
                <SelectItem
                  value="20"
                  className="cursor-pointer rounded-none font-mono text-xs"
                >
                  20
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Page numbers & Prev / Next */}
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
          {useLinks && !isFirstPage && !isLoading && pageHrefTemplate ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className={NAV_BUTTON_CLASS}
            >
              <Link href={buildPageHref(pageHrefTemplate, currentPage - 1)}>
                <ChevronLeft className="size-3.5" />
                <span className="hidden sm:inline">
                  {t("paginationPrevious")}
                </span>
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFirstPage || isLoading}
              onClick={() => onPageChange?.(currentPage - 1)}
              className={NAV_BUTTON_CLASS}
            >
              <ChevronLeft className="size-3.5" />
              <span className="hidden sm:inline">
                {t("paginationPrevious")}
              </span>
            </Button>
          )}

          {/* Numeric page items & Ellipsis */}
          <div className="flex items-center gap-1">
            {paginationItems.map((item, index) => {
              if (item === "...") {
                return (
                  <span
                    key={`ellipsis-${index}`}
                    className="flex size-8 items-center justify-center font-mono text-[#686c72] select-none dark:text-[#9a9fa5]"
                  >
                    …
                  </span>
                );
              }

              const isCurrent = item === currentPage;
              const pageClassName = `size-8 cursor-pointer rounded-none font-mono text-xs tabular-nums shadow-none transition-colors ${
                isCurrent
                  ? "pointer-events-none border border-[#090a0c] bg-[#090a0c] font-semibold text-[#fafafa] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                  : "border border-[#090a0c]/12 bg-transparent font-normal text-[#090a0c] hover:border-[#0069d3] hover:bg-[#f4f5f7] hover:text-[#0069d3] dark:border-white/12 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
              }`;

              if (useLinks && !isCurrent && !isLoading && pageHrefTemplate) {
                return (
                  <Button
                    key={`page-${item}`}
                    asChild
                    variant="outline"
                    size="icon"
                    className={pageClassName}
                  >
                    <Link href={buildPageHref(pageHrefTemplate, item)}>
                      {item}
                    </Link>
                  </Button>
                );
              }

              return (
                <Button
                  key={`page-${item}`}
                  type="button"
                  variant={isCurrent ? "default" : "outline"}
                  size="icon"
                  aria-current={isCurrent ? "page" : undefined}
                  disabled={isLoading}
                  onClick={() => onPageChange?.(item)}
                  className={pageClassName}
                >
                  {item}
                </Button>
              );
            })}
          </div>

          {useLinks && !isLastPage && !isLoading && pageHrefTemplate ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className={NAV_BUTTON_CLASS}
            >
              <Link href={buildPageHref(pageHrefTemplate, currentPage + 1)}>
                <span className="hidden sm:inline">{t("paginationNext")}</span>
                <ChevronRight className="size-3.5" />
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLastPage || isLoading}
              onClick={() => onPageChange?.(currentPage + 1)}
              className={NAV_BUTTON_CLASS}
            >
              <span className="hidden sm:inline">{t("paginationNext")}</span>
              <ChevronRight className="size-3.5" />
            </Button>
          )}
          </div>
        )}
      </div>
    </nav>
  );
}
