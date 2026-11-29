"use client";

import { useTranslations } from "next-intl";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  FileSignature,
  Layers,
  ScrollText,
  ShieldAlert,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import type { DisputeDetailType } from "@shared/types";
import {
  formatResolutionCurrency,
  useResolutionHelpers,
} from "@/app/(client)/_components/disputes/resolution-utils";

interface ExpertContractSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dispute: DisputeDetailType;
  contractCode: string | null;
  clientDisplay?: string;
  freelancerDisplay?: string;
}

const CONTRACT_STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-sky-50 text-[#0069D3] dark:bg-sky-950/50 dark:text-sky-300",
  COMPLETED:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  DISPUTED:
    "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  CANCELLED: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  REJECTED: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  EXPIRED:
    "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
};

const MILESTONE_STATUS_STYLES: Record<string, string> = {
  COMPLETED:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  DISPUTED:
    "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  SUBMITTED: "bg-sky-50 text-[#0069D3] dark:bg-sky-950/50 dark:text-sky-300",
  IN_PROGRESS:
    "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  CHANGES_REQUESTED:
    "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  LATE: "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
};

/**
 * Right-side detail drawer allowing Frevia Experts to inspect full Contract
 * context, agreed terms, and every Milestone breakdown during arbitration.
 */
export function ExpertContractSheet({
  open,
  onOpenChange,
  dispute,
  contractCode,
  clientDisplay,
  freelancerDisplay,
}: ExpertContractSheetProps) {
  const t = useTranslations("expertDisputes");
  const ts = useTranslations("expertDisputes.contractSheet");
  const { formatDate } = useResolutionHelpers();

  const contract = dispute.milestone?.contract;
  const milestones = contract?.milestones ?? [];
  const completedCount = milestones.filter(
    (m) => m.status === "COMPLETED",
  ).length;

  const translateContractStatus = (status?: string | null) => {
    if (!status) return "—";
    try {
      return t(`contractStatuses.${status}`);
    } catch {
      return status;
    }
  };

  const translateMilestoneStatus = (status: string) => {
    try {
      return t(`milestoneStatuses.${status}`);
    } catch {
      return status;
    }
  };

  const translatePaymentStatus = (status: string) => {
    try {
      return t(`paymentStatuses.${status}`);
    } catch {
      return status;
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl overflow-y-auto p-6 flex flex-col justify-between gap-6 font-sans border-l border-border bg-white dark:bg-zinc-950 z-50"
      >
        <div className="space-y-5">
          {/* Header */}
          <SheetHeader className="p-0 pb-4 border-b border-zinc-200/80 dark:border-zinc-800 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2 pr-6">
              <div className="space-y-1">
                <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                  <ScrollText className="size-4 text-muted-foreground shrink-0" />
                  <span>{ts("title")}</span>
                  {contractCode && (
                    <span className="font-mono text-xs text-muted-foreground font-normal">
                      {contractCode}
                    </span>
                  )}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {ts("subtitle")}
                </SheetDescription>
              </div>

              {contract?.status && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    CONTRACT_STATUS_STYLES[contract.status] ??
                    "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {translateContractStatus(contract.status)}
                </span>
              )}
            </div>
          </SheetHeader>

          {/* Key Contract Metrics */}
          {contract && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  {ts("contractValue")}
                </span>
                <span className="text-sm font-semibold tabular-nums text-foreground">
                  {formatResolutionCurrency(contract.totalAmount ?? 0)}
                </span>
              </div>

              <div className="rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  {ts("signatures")}
                </span>
                <span className="font-medium text-foreground inline-flex items-center gap-1.5">
                  <FileSignature className="size-3.5 text-muted-foreground" />
                  {contract.signedByClient && contract.signedByFreelancer
                    ? ts("bothSigned")
                    : ts("partialSigned")}
                </span>
              </div>

              <div className="rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  {ts("signedAt")}
                </span>
                <span className="font-medium text-foreground">
                  {formatDate(contract.signedAt)}
                </span>
              </div>

              <div className="rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  {ts("expiresAt")}
                </span>
                <span className="font-medium text-foreground">
                  {formatDate(contract.expiresAt)}
                </span>
              </div>
            </div>
          )}

          {/* Parties summary */}
          {(clientDisplay || freelancerDisplay) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-y border-zinc-200/70 dark:border-zinc-800 py-3">
              <div className="space-y-0.5 min-w-0">
                <span className="text-[11px] text-muted-foreground block">
                  {t("clientLabel")}
                </span>
                <p className="font-medium text-foreground truncate">
                  {clientDisplay || "—"}
                </p>
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="text-[11px] text-muted-foreground block">
                  {t("freelancerLabel")}
                </span>
                <p className="font-medium text-foreground truncate">
                  {freelancerDisplay || "—"}
                </p>
              </div>
            </div>
          )}

          {/* Project / Job Overview */}
          <div className="space-y-1.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Briefcase className="size-3.5" />
              <span>{ts("jobOverview")}</span>
            </h3>
            <p className="font-medium text-sm text-foreground">
              {contract?.job?.title || t("projectFromContract")}
            </p>
            <div className="max-h-36 overflow-y-auto rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 p-3 text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
              {contract?.job?.description || ts("noJobDescription")}
            </div>
          </div>

          {/* Agreed Contract Terms */}
          <div className="space-y-1.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[11px] text-muted-foreground flex items-center gap-1.5">
              <ScrollText className="size-3.5" />
              <span>{ts("agreedTerms")}</span>
            </h3>
            <div className="max-h-44 overflow-y-auto rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 p-3 text-foreground/90 whitespace-pre-wrap break-words leading-relaxed">
              {contract?.terms || ts("noTerms")}
            </div>
          </div>

          {/* All Milestones in Contract */}
          <div className="space-y-2.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Layers className="size-3.5" />
              <span>
                {ts("milestonesSection", {
                  completed: completedCount,
                  total: milestones.length,
                })}
              </span>
            </h3>

            {milestones.length === 0 ? (
              <p className="text-muted-foreground italic">{ts("noMilestones")}</p>
            ) : (
              <div className="space-y-2.5">
                {milestones.map((m, idx) => {
                  const isDisputed = m.id === dispute.milestoneId;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                        isDisputed
                          ? "border-rose-300/80 dark:border-rose-800/70 bg-rose-50/40 dark:bg-rose-950/20"
                          : "border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] text-muted-foreground">
                              #{idx + 1}
                            </span>
                            <span className="font-semibold text-foreground">
                              {m.title}
                            </span>
                            {isDisputed && (
                              <Badge
                                variant="secondary"
                                className="inline-flex items-center gap-1 bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200 text-[10px]"
                              >
                                <ShieldAlert className="size-2.5" />
                                {ts("disputedMilestoneBadge")}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <span className="font-semibold tabular-nums text-foreground shrink-0">
                          {formatResolutionCurrency(m.amount)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                            MILESTONE_STATUS_STYLES[m.status] ??
                            "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {m.status === "COMPLETED" && (
                            <CheckCircle2 className="size-3" />
                          )}
                          {translateMilestoneStatus(m.status)}
                        </span>
                        <span className="rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-muted-foreground">
                          {translatePaymentStatus(m.paymentStatus)}
                        </span>
                        {m.dueDate && (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Calendar className="size-3" />
                            {ts("dueDate", { date: formatDate(m.dueDate) })}
                          </span>
                        )}
                      </div>

                      <p className="text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
                        {m.description || ts("noMilestoneDesc")}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 rounded-full px-4 text-xs cursor-pointer"
          >
            {ts("close")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
