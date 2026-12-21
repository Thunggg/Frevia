"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from "@/components/icons";
import { contractApiRequest } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import { getTodayDateInputValue, toEndOfDayIso } from "@/lib/format";
import type { SubmittedProposalStatusType } from "@shared/types";

export interface ProposalForContract {
  id: number;
  status: SubmittedProposalStatusType;
  bidAmount: number;
  deliveryDays: number;
  coverLetter?: string;
  freelancer: {
    id: number;
    displayName: string;
    avatarUrl?: string | null;
    title?: string | null;
  };
}

interface MilestoneInputItem {
  id: string;
  title: string;
  description: string;
  amount: number | string;
  dueDate: string;
}

interface CreateContractDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal: ProposalForContract | null;
  jobId: number;
  jobTitle: string;
}

export function CreateContractDialog({
  open,
  onOpenChange,
  proposal,
  jobId,
  jobTitle,
}: CreateContractDialogProps) {
  const t = useTranslations("createContract");
  const router = useRouter();
  const queryClient = useQueryClient();
  const format = useFormatter();
  const { can } = useActionPermission();
  const canCreateContract = can("POST", "/api/contracts");

  const [totalAmount, setTotalAmount] = useState<number | string>("");
  const [expiresAt, setExpiresAt] = useState<string>("");
  const [terms, setTerms] = useState<string>("");
  const [milestones, setMilestones] = useState<MilestoneInputItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Khởi tạo dữ liệu form khi proposal thay đổi hoặc sheet mở
  useEffect(() => {
    if (proposal && open) {
      const bid = Number(proposal.bidAmount);
      const initialBid = !isNaN(bid) && bid > 0 ? String(bid) : "";
      setTotalAmount(initialBid);
      setTerms(t("defaultTerms", { jobTitle }));
      setExpiresAt("");

      // Mặc định tạo 1 milestone đầu tiên ứng với toàn bộ số tiền đề xuất
      setMilestones([
        {
          id: `m-${Date.now()}-1`,
          title: t("defaultMilestoneTitle", { jobTitle }),
          description: t("defaultMilestoneDesc"),
          amount: initialBid,
          dueDate: "",
        },
      ]);
    }
  }, [proposal, jobTitle, open, t]);

  // Khi người dùng đổi totalAmount và chỉ có 1 milestone duy nhất, tự đồng bộ số tiền milestone
  const handleTotalAmountChange = (newVal: number | string) => {
    setTotalAmount(newVal);
    if (milestones.length === 1) {
      setMilestones((prev) => [
        {
          ...prev[0]!,
          amount: newVal,
        },
      ]);
    }
  };

  // Tính tổng số tiền các milestones
  const milestonesTotal = useMemo(() => {
    return milestones.reduce((sum, item) => {
      const val = typeof item.amount === "number" ? item.amount : parseFloat(item.amount) || 0;
      return sum + val;
    }, 0);
  }, [milestones]);

  const targetAmount = typeof totalAmount === "number" ? totalAmount : parseFloat(totalAmount) || 0;
  const isBudgetValid = targetAmount > 0;
  const isAmountMatch = Math.abs(milestonesTotal - targetAmount) < 0.01;
  const amountDiff = Math.round((targetAmount - milestonesTotal) * 100) / 100;

  const handleAddMilestone = () => {
    const nextIndex = milestones.length + 1;
    const remaining = amountDiff > 0 ? amountDiff : 0;

    setMilestones((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}-${nextIndex}`,
        title: t("milestoneDefaultName", { index: nextIndex }),
        description: "",
        amount: remaining > 0 ? remaining : 0,
        dueDate: "",
      },
    ]);
  };

  const handleRemoveMilestone = (id: string) => {
    if (milestones.length <= 1) return;
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  };

  const handleMilestoneChange = (
    id: string,
    field: keyof MilestoneInputItem,
    value: string | number,
  ) => {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    );
  };

  const todayStr = getTodayDateInputValue();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal || !canCreateContract) return;

    if (!isBudgetValid) {
      toastError({ message: t("validation.budgetRequired") });
      return;
    }

    if (!expiresAt) {
      toastError({ message: t("validation.endDateRequired") });
      return;
    }

    if (expiresAt < todayStr) {
      toastError({ message: t("validation.endDatePast") });
      return;
    }

    if (!isAmountMatch) {
      toastError({
        message: t("validation.amountMismatch", {
          milestonesTotal,
          targetAmount,
        }),
      });
      return;
    }

    for (let i = 0; i < milestones.length; i++) {
      const m = milestones[i];
      if (!m) continue;
      if (!m.title.trim()) {
        toastError({
          message: t("validation.milestoneTitleRequired", { index: i + 1 }),
        });
        return;
      }
      const numAmount = typeof m.amount === "number" ? m.amount : parseFloat(m.amount);
      if (isNaN(numAmount) || numAmount <= 0) {
        toastError({
          message: t("validation.milestoneAmountRequired", { index: i + 1 }),
        });
        return;
      }
      if (!m.dueDate) {
        toastError({
          message: t("validation.milestoneDueDateRequired", { index: i + 1 }),
        });
        return;
      }
      if (m.dueDate < todayStr) {
        toastError({
          message: t("validation.milestoneDueDatePast", { index: i + 1 }),
        });
        return;
      }
      if (m.dueDate > expiresAt) {
        toastError({
          message: t("validation.milestoneDueDateExceeds", { index: i + 1 }),
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        proposalId: proposal.id,
        totalAmount: targetAmount,
        terms: terms.trim() || undefined,
        expiresAt: toEndOfDayIso(expiresAt),
        milestones: milestones.map((m) => ({
          title: m.title.trim(),
          description: m.description.trim() || undefined,
          amount: Number(m.amount),
          dueDate: toEndOfDayIso(m.dueDate),
        })),
      };

      const res = await contractApiRequest.create(payload);
      const contract = res.data;

      await queryClient.invalidateQueries({
        queryKey: ["client-job-proposals", jobId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["contracts-list"],
      });

      toastSuccess({
        message: t("createdAndHired"),
      });

      onOpenChange(false);

      if (contract?.slug) {
        router.push(`/client/contracts/${contract.slug}`);
      } else {
        router.push("/client/contracts");
      }
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("createFailedDetailed"),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canCreateContract) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="z-50 flex w-full flex-col gap-0 overflow-hidden border-l border-[#090a0c]/15 bg-[#ffffff] p-0 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-xl md:max-w-2xl"
      >
        <SheetHeader className="shrink-0 border-b border-[#090a0c]/12 bg-[#ffffff] px-6 py-5 pr-12 text-left dark:border-white/10 dark:bg-[#121416]">
          <SheetTitle className="text-lg font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
            {t("dialogTitle")}
          </SheetTitle>
          <SheetDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("dialogDescription", { jobTitle })}
          </SheetDescription>
        </SheetHeader>

        {proposal ? (
          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Freelancer & Proposal Summary Row */}
              <div className="flex items-center justify-between border-b border-[#090a0c]/12 pb-5 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <Avatar className="size-11 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                    <AvatarImage
                      src={proposal.freelancer.avatarUrl || undefined}
                    />
                    <AvatarFallback className="rounded-none bg-[#f4f5f7] font-mono text-xs font-bold text-[#090a0c] dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
                      {proposal.freelancer.displayName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h4 className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                      {proposal.freelancer.displayName}
                    </h4>
                    <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                      {proposal.freelancer.title || t("freelancerFallbackTitle")}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("proposalBid")}
                  </span>
                  <span className="font-mono text-base font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                    ${format.number(proposal.bidAmount)}
                  </span>
                  <span className="block font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("estDays", { days: proposal.deliveryDays })}
                  </span>
                </div>
              </div>

              {/* Budget & Expiration Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("totalBudgetLabel")}{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute top-2.5 left-3 size-4 text-[#686c72] dark:text-[#9a9fa5]" />
                    <Input
                      type="text"
                      inputMode="decimal"
                      required
                      value={totalAmount}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        let val = e.target.value.replace(/[^\d.]/g, "");
                        if (/^0\d/.test(val)) {
                          val = val.replace(/^0+/, "");
                          if (val === "") val = "0";
                        }
                        handleTotalAmountChange(val);
                      }}
                      className="h-10 rounded-none border-[#090a0c]/15 bg-[#ffffff] pl-9 font-mono text-sm font-medium focus-visible:border-[#0069D3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
                      placeholder={t("amountPlaceholder")}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("totalBudgetHint")}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("endDateLabel")} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="absolute top-2.5 left-3 size-4 text-[#686c72] dark:text-[#9a9fa5]" />
                    <Input
                      type="date"
                      required
                      min={todayStr}
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="h-10 rounded-none border-[#090a0c]/15 bg-[#ffffff] pl-9 font-mono text-sm focus-visible:border-[#0069D3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("endDateHint")}
                  </p>
                </div>
              </div>

              {/* Milestones Section */}
              <div className="space-y-4 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                      {t("milestonesHeading")}
                      <span className="font-mono text-xs font-medium text-[#686c72] dark:text-[#9a9fa5]">
                        ({milestones.length})
                      </span>
                    </h4>
                    <p className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                      {t("milestonesSubtitle")}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddMilestone}
                    className="h-8 shrink-0 cursor-pointer gap-1 rounded-none border-[#0069D3]/40 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#0069D3] transition-colors hover:bg-[#0069D3]/5 dark:border-[#388efa]/40 dark:text-[#388efa]"
                  >
                    <Plus className="size-3.5" />
                    {t("addMilestone")}
                  </Button>
                </div>

                {/* Milestones List */}
                <div className="space-y-3">
                  {milestones.map((m, idx) => {
                    const isDateExceeding = Boolean(
                      expiresAt && m.dueDate && m.dueDate > expiresAt,
                    );

                    return (
                      <div
                        key={m.id}
                        className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/60 p-3.5 transition-colors dark:border-white/10 dark:bg-[#1a1d21]/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-1 items-center gap-2">
                            <span className="w-4 shrink-0 text-center font-mono text-xs font-bold text-[#686c72] dark:text-[#9a9fa5]">
                              {idx + 1}.
                            </span>
                            <Input
                              type="text"
                              required
                              value={m.title}
                              onChange={(e) =>
                                handleMilestoneChange(
                                  m.id,
                                  "title",
                                  e.target.value,
                                )
                              }
                              placeholder={t("milestoneTitlePlaceholder", {
                                index: idx + 1,
                              })}
                              className="h-8 flex-1 rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs font-medium focus-visible:border-[#0069D3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#121416]"
                            />
                          </div>

                          <div className="flex w-36 items-center gap-2">
                            <div className="relative flex-1">
                              <DollarSign className="absolute top-2 left-2.5 size-3 text-[#686c72] dark:text-[#9a9fa5]" />
                              <Input
                                type="text"
                                inputMode="decimal"
                                required
                                value={m.amount}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  let val = e.target.value.replace(/[^\d.]/g, "");
                                  if (/^0\d/.test(val)) {
                                    val = val.replace(/^0+/, "");
                                    if (val === "") val = "0";
                                  }
                                  handleMilestoneChange(
                                    m.id,
                                    "amount",
                                    val,
                                  );
                                }}
                                placeholder={t("amountFieldPlaceholder")}
                                className="h-8 rounded-none border-[#090a0c]/15 bg-[#ffffff] pl-7 text-right font-mono text-xs font-semibold focus-visible:border-[#0069D3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#121416]"
                              />
                            </div>

                            {milestones.length > 1 ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemoveMilestone(m.id)}
                                className="size-8 cursor-pointer rounded-none text-[#686c72] transition-colors hover:text-rose-500 dark:text-[#9a9fa5]"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            ) : null}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 pl-6 sm:grid-cols-3">
                          <div className="sm:col-span-2">
                            <Input
                              type="text"
                              value={m.description}
                              onChange={(e) =>
                                handleMilestoneChange(
                                  m.id,
                                  "description",
                                  e.target.value,
                                )
                              }
                              placeholder={t("deliverablesPlaceholder")}
                              className="h-8 rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs focus-visible:border-[#0069D3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#121416]"
                            />
                          </div>
                          <div>
                            <Input
                              type="date"
                              required
                              min={todayStr}
                              max={expiresAt || undefined}
                              aria-label={t("milestoneDueDateAria", {
                                index: idx + 1,
                              })}
                              value={m.dueDate}
                              onChange={(e) =>
                                handleMilestoneChange(
                                  m.id,
                                  "dueDate",
                                  e.target.value,
                                )
                              }
                              className={`h-8 rounded-none bg-[#ffffff] font-mono text-xs focus-visible:border-[#0069D3] focus-visible:ring-0 dark:bg-[#121416] ${isDateExceeding
                                ? "border-rose-500 text-rose-600 dark:text-rose-400"
                                : "border-[#090a0c]/15 dark:border-white/12"
                                }`}
                            />
                          </div>
                        </div>

                        {isDateExceeding && (
                          <p className="pl-6 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            {t("dueDateExceedsError", { date: expiresAt })}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Milestones vs Budget Balance Status (No border, no background color) */}
                <div className="flex items-center justify-between pt-1 text-xs">
                  <div
                    className={`flex items-center gap-1.5 font-medium ${isAmountMatch
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                      }`}
                  >
                    {isAmountMatch ? (
                      <CheckCircle2 className="size-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="size-4 shrink-0" />
                    )}
                    <span>
                      {isAmountMatch
                        ? t("milestonesMatchBudget")
                        : amountDiff > 0
                          ? t("remainingToAllocate", {
                            amount: amountDiff.toLocaleString(),
                          })
                          : t("milestonesExceedBudget", {
                            amount: Math.abs(amountDiff).toLocaleString(),
                          })}
                    </span>
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                    ${milestonesTotal.toLocaleString()} / $
                    {targetAmount.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Terms / Scope of Work */}
              <div className="border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("termsSectionLabel")}
                </label>
                <Textarea
                  rows={4}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="resize-none rounded-none border-[#090a0c]/15 bg-[#ffffff] text-xs leading-relaxed focus-visible:border-[#0069D3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
                  placeholder={t("termsSectionPlaceholder")}
                />
              </div>
            </div>

            {/* Sticky Footer Actions */}
            <SheetFooter className="flex shrink-0 flex-row items-center justify-end gap-2.5 border-t border-[#090a0c]/12 bg-[#f4f5f7] px-6 py-4 dark:border-white/10 dark:bg-[#1a1d21] sm:space-x-0">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] dark:border-white/15"
              >
                {t("cancel")}
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting || !isBudgetValid}
                className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-6 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] transition-colors hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              >
                {isSubmitting ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <FileText className="mr-1.5 size-3.5" />
                )}
                {t("createAndHire")}
              </Button>
            </SheetFooter>
          </form>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
