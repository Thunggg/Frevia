"use client";

import { useTranslations } from "next-intl";
import { Activity, FileText, FolderGit2, Layers } from "lucide-react";

export type MilestoneTabKey = "overview" | "submissions" | "files" | "activity";

interface MilestoneDetailTabsProps {
  activeTab: MilestoneTabKey;
  onTabChange: (tab: MilestoneTabKey) => void;
  submissionCount?: number;
  fileCount?: number;
  canViewSubmissions?: boolean;
  canViewFiles?: boolean;
}

export function MilestoneDetailTabs({
  activeTab,
  onTabChange,
  submissionCount = 0,
  fileCount = 0,
  canViewSubmissions = true,
  canViewFiles = true,
}: MilestoneDetailTabsProps) {
  const t = useTranslations("milestoneWorkspace.tabs");
  const allTabs = [
    {
      key: "overview" as const,
      label: t("overview"),
      icon: Layers,
      visible: true,
    },
    {
      key: "submissions" as const,
      label: t("submissions"),
      icon: FolderGit2,
      count: submissionCount,
      visible: canViewSubmissions,
    },
    {
      key: "files" as const,
      label: t("files"),
      icon: FileText,
      count: fileCount,
      visible: canViewFiles,
    },
    {
      key: "activity" as const,
      label: t("activity"),
      icon: Activity,
      visible: true,
    },
  ];

  const tabs = allTabs.filter((t) => t.visible);

  return (
    <div className="flex h-9 w-fit items-center gap-1 overflow-x-auto rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-1 text-xs dark:border-white/10 dark:bg-[#121416] scrollbar-none">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.key;

        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onTabChange(tab.key)}
            className={`
              inline-flex h-7 cursor-pointer items-center gap-1.5
              whitespace-nowrap rounded-none px-3
              font-mono text-[11px] uppercase tracking-[0.05em] transition-all
              ${
                isActive
                  ? "bg-[#ffffff] font-semibold text-[#090a0c] dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                  : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
              }
            `}
          >
            <Icon className="size-3" />
            <span>{tab.label}</span>
            {typeof tab.count === "number" && tab.count > 0 && (
              <span
                className={`
                  rounded-none px-1.5 py-0 font-mono text-[10px] font-semibold leading-tight tabular-nums
                  ${
                    isActive
                      ? "bg-[#0069D3]/10 text-[#0069D3] dark:bg-[#388efa]/15 dark:text-[#388efa]"
                      : "bg-[#090a0c]/10 text-[#686c72] dark:bg-white/10 dark:text-[#9a9fa5]"
                  }
                `}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
