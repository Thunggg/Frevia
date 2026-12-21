"use client";

import type { ContractStatus } from "./contract-status-badge";

export interface StatusTabItem {
  label: string;
  value: ContractStatus | "ALL";
}

interface ContractStatusTabsProps {
  tabs: StatusTabItem[];
  selectedTab: ContractStatus | "ALL";
  onSelectTab: (tab: ContractStatus | "ALL") => void;
  counts: Record<string, number>;
}

export function ContractStatusTabs({
  tabs,
  selectedTab,
  onSelectTab,
  counts,
}: ContractStatusTabsProps) {
  return (
    <div className="
      flex items-center gap-1.5
      overflow-x-auto border border-[#090a0c]/12
      bg-[#f4f5f7] p-1 text-xs
      dark:border-white/10 dark:bg-[#121416] scrollbar-none
    ">
      {tabs.map((tab) => {
        const isActive = selectedTab === tab.value;
        const count = counts[tab.value as keyof typeof counts] ?? 0;

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onSelectTab(tab.value)}
            className={`
              inline-flex h-7 cursor-pointer
              items-center gap-1.5
              whitespace-nowrap rounded-none border
              px-3 font-mono text-[11px] uppercase tracking-[0.06em]
              transition-colors
              ${
                isActive
                  ? "border-[#090a0c]/15 bg-[#ffffff] font-semibold text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                  : "border-transparent font-medium text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
              }
            `}
          >
            <span>{tab.label}</span>

            {count > 0 && (
              <span
                className={`
                  font-mono text-[10px] font-semibold tabular-nums leading-tight
                  ${
                    isActive
                      ? "text-[#0069d3] dark:text-[#388efa]"
                      : "text-[#686c72] dark:text-[#9a9fa5]"
                  }
                `}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

