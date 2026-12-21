"use client";

import Link from "next/link";
import { FileText } from "@/components/icons";

interface ContractEmptyStateProps {
  selectedTab: string;
  basePath: string;
  t: (key: string, values?: Record<string, string | number>) => string;
  tStatus: (status: string) => string;
}

export function ContractEmptyState({
  selectedTab,
  basePath,
  t,
  tStatus,
}: ContractEmptyStateProps) {
  const isFreelancer = basePath === "/freelancer";

  return (
    <div className="
      flex flex-col items-center
      justify-center rounded-none
      border border-dashed
      border-[#090a0c]/15 bg-[#f4f5f7]
      px-6 py-16 text-center
      dark:border-white/12 dark:bg-[#121416]
    ">
      <div className="
        mb-4 flex size-12
        items-center justify-center
        rounded-none border border-[#090a0c]/12
        bg-[#ffffff] text-[#686c72]
        dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]
      ">
        <FileText className="size-6" />
      </div>

      <p className="text-base font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
        {t("emptyTitle")}
      </p>

      <p className="mx-auto mt-1 max-w-sm text-xs text-[#686c72] dark:text-[#9a9fa5]">
        {selectedTab !== "ALL"
          ? t("emptyFiltered", {
              status: tStatus(selectedTab),
            })
          : isFreelancer
            ? t("emptyFreelancer")
            : t("emptyClient")}
      </p>

      <div className="mt-5">
        <Link
          href={isFreelancer ? "/freelancer/find-work/best-matches" : "/client/jobs"}
          className="
            inline-flex h-9
            items-center justify-center
            rounded-none border border-[#090a0c]
            bg-[#090a0c] px-4 font-mono text-[11px] font-medium
            uppercase tracking-[0.06em] text-[#fafafa] transition-colors
            hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white
            dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]
            dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]
          "
        >
          {isFreelancer ? t("findWork") : t("viewJobProposals")}
        </Link>
      </div>
    </div>
  );
}

