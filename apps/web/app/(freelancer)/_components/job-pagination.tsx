"use client";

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

export type JobPaginationProps = {
  currentPage: number;
  totalPages: number;
  totalResults: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  isLoading?: boolean;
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

  // Nếu ở gần đầu (1, 2, 3, 4)
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }

  // Nếu ở gần cuối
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

  // Nếu ở giữa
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

export function JobPagination({
  currentPage,
  totalPages,
  totalResults,
  pageSize,
  onPageChange,
  onPageSizeChange,
  isLoading = false,
}: JobPaginationProps) {
  const t = useTranslations("findWork");

  if (totalResults === 0 || totalPages <= 1) return null;

  const from = Math.min((currentPage - 1) * pageSize + 1, totalResults);
  const to = Math.min(currentPage * pageSize, totalResults);
  const paginationItems = getPaginationItems(currentPage, totalPages);

  return (
    <div className="mt-8 flex flex-col justify-between gap-4 border-t border-[#090a0c]/12 pt-6 font-sans text-xs sm:flex-row sm:items-center dark:border-white/10">
      {/* 1. Result Count */}
      <div className="flex items-center font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
        <span>{t("paginationShowing", { from, to, total: totalResults })}</span>
      </div>

      {/* 2. Controls: Page size + Page buttons */}
      <div className="flex flex-wrap items-center gap-3 self-center sm:self-auto">
        {/* Page size selector: 10, 20 */}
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
              <SelectContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1 shadow-lg dark:border-white/12 dark:bg-[#121416]">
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
        <div className="flex items-center gap-1">
          {/* Previous button: Disabled ở trang đầu */}
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage <= 1 || isLoading}
            onClick={() => onPageChange(currentPage - 1)}
            className="h-8 cursor-pointer gap-1 rounded-none border-[#090a0c]/12 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[#090a0c] shadow-none hover:border-[#0069d3] hover:bg-[#f4f5f7] hover:text-[#0069d3] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/12 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">{t("paginationPrevious")}</span>
          </Button>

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
              return (
                <Button
                  key={`page-${item}`}
                  variant={isCurrent ? "default" : "outline"}
                  size="icon"
                  disabled={isLoading}
                  onClick={() => onPageChange(item)}
                  className={`size-8 cursor-pointer rounded-none font-mono text-xs tabular-nums shadow-none transition-colors ${
                    isCurrent
                      ? "pointer-events-none border border-[#090a0c] bg-[#090a0c] font-semibold text-[#fafafa] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                      : "border border-[#090a0c]/12 bg-transparent font-normal text-[#090a0c] hover:border-[#0069d3] hover:bg-[#f4f5f7] hover:text-[#0069d3] dark:border-white/12 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
                  }`}
                >
                  {item}
                </Button>
              );
            })}
          </div>

          {/* Next button: Disabled ở trang cuối */}
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages || isLoading}
            onClick={() => onPageChange(currentPage + 1)}
            className="h-8 cursor-pointer gap-1 rounded-none border-[#090a0c]/12 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[#090a0c] shadow-none hover:border-[#0069d3] hover:bg-[#f4f5f7] hover:text-[#0069d3] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/12 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
          >
            <span className="hidden sm:inline">{t("paginationNext")}</span>
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

