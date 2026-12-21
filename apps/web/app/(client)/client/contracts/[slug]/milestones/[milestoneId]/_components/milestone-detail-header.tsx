"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft } from "lucide-react";
import { useActionPermission } from "@/hooks/use-action-permission";
import type { ContractDetailType, MilestoneType } from "@shared/types";

interface MilestoneDetailHeaderProps {
  contract: ContractDetailType;
  milestone: MilestoneType;
  basePath?: string;
}

export function MilestoneDetailHeader({
  contract,
  milestone,
  basePath = "/client",
}: MilestoneDetailHeaderProps) {
  const t = useTranslations("milestoneWorkspace.breadcrumb");
  const { can } = useActionPermission();
  const canViewMilestones = can("GET", "/api/contracts/:contractId/milestones");

  const rawSlug = contract.slug || String(contract.id);
  const contractSlug = encodeURIComponent(rawSlug);
  const contractCode =
    contract.slug?.startsWith("CTR-") || contract.slug?.startsWith("CON-")
      ? `#${contract.slug}`
      : `#CON-${contract.id}`;

  const milestoneCode = `MLS-${String(milestone.id).padStart(4, "0")}`;

  return (
    <div className="space-y-3 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
      {/* ── Breadcrumb ── */}
      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
        <Link
          href={`${basePath}/contracts`}
          className="inline-flex items-center gap-1 transition-colors hover:text-[#090a0c] dark:hover:text-[#f0f2f5]"
        >
          <ChevronLeft className="size-4" />
          <span>{t("contracts")}</span>
        </Link>
        <span>/</span>
        <Link
          href={`${basePath}/contracts/${contractSlug}`}
          className="transition-colors hover:text-[#090a0c] dark:hover:text-[#f0f2f5]"
        >
          {contract.slug || contractCode}
        </Link>
        {canViewMilestones && (
          <>
            <span>/</span>
            <Link
              href={`${basePath}/contracts/${contractSlug}/milestones`}
              className="transition-colors hover:text-[#090a0c] dark:hover:text-[#f0f2f5]"
            >
              {t("milestones")}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">{milestoneCode}</span>
      </div>
    </div>
  );
}
