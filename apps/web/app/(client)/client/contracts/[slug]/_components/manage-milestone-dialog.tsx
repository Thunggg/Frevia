"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { DollarSign, Flag, Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import { Button } from "@repo/ui/components/shadcn/button";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { contractApiRequest } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import {
  getTodayDateInputValue,
  toDateInputValue,
  toEndOfDayIso,
} from "@/lib/format";

export interface MilestoneItemData {
  id: number;
  title: string;
  description?: string | null;
  amount: number;
  dueDate?: Date | string | null;
  status?: string;
  paymentStatus?: string | null;
}

interface ManageMilestoneDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: number;
  totalContractAmount: number;
  currentAllocatedAmount: number;
  contractExpiresAt?: Date | string | null;
  milestoneToEdit?: MilestoneItemData | null;
  isAmountLocked?: boolean;
  onSuccess?: () => void;
}

export function ManageMilestoneDialog({
  open,
  onOpenChange,
  contractId,
  totalContractAmount,
  currentAllocatedAmount,
  contractExpiresAt,
  milestoneToEdit,
  isAmountLocked = false,
  onSuccess,
}: ManageMilestoneDialogProps) {
  const queryClient = useQueryClient();
  const t = useTranslations("contractWorkspace.manageMilestone");
  const tCommon = useTranslations("common");
  const { can } = useActionPermission();

  const canCreateMilestone = can("POST", "/api/contracts/:contractId/milestones");
  const canUpdateMilestone = can("PATCH", "/api/contracts/:contractId/milestones/:id");
  const hasPermission = milestoneToEdit ? canUpdateMilestone : canCreateMilestone;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number | string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayStr = getTodayDateInputValue();
  const contractEndDateStr = toDateInputValue(contractExpiresAt);

  // Remaining budget available to allocate
  const unallocatedAmount = Math.max(
    0,
    totalContractAmount - currentAllocatedAmount,
  );
  const maxAvailable = milestoneToEdit
    ? unallocatedAmount + Number(milestoneToEdit.amount)
    : unallocatedAmount;

  useEffect(() => {
    if (open) {
      if (milestoneToEdit) {
        setTitle(milestoneToEdit.title);
        setDescription(milestoneToEdit.description || "");
        setAmount(milestoneToEdit.amount ? String(Number(milestoneToEdit.amount)) : "");
        setDueDate(toDateInputValue(milestoneToEdit.dueDate));
      } else {
        setTitle("");
        setDescription("");
        setAmount(maxAvailable > 0 ? String(maxAvailable) : "");
        setDueDate("");
      }
    }
  }, [milestoneToEdit, open, maxAvailable]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hasPermission) {
      toastError({ message: t("noPermission") });
      return;
    }

    if (!title.trim()) {
      toastError({ message: t("titleRequired") });
      return;
    }

    const parsedAmount = typeof amount === "number" ? amount : parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toastError({ message: t("amountRequired") });
      return;
    }

    if (totalContractAmount > 0 && parsedAmount > maxAvailable) {
      toastError({
        message: t("amountExceeds", {
          amount: `$${maxAvailable.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        }),
      });
      return;
    }

    if (!contractExpiresAt) {
      toastError({
        message: t("contractEndDateRequired"),
      });
      return;
    }

    if (!dueDate) {
      toastError({ message: t("dueDateRequired") });
      return;
    }

    if (dueDate < todayStr) {
      toastError({ message: t("dueDatePast") });
      return;
    }

    if (contractEndDateStr && dueDate > contractEndDateStr) {
      toastError({
        message: t("dueDateExceedsContract", { date: contractEndDateStr }),
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedDueDate = toEndOfDayIso(dueDate);

      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        amount: parsedAmount,
        dueDate: formattedDueDate,
      };

      if (milestoneToEdit) {
        await contractApiRequest.updateMilestone(
          contractId,
          milestoneToEdit.id,
          payload,
        );
        toastSuccess({ message: t("updated") });
      } else {
        await contractApiRequest.createMilestone(contractId, payload);
        toastSuccess({ message: t("created") });
      }

      await queryClient.invalidateQueries({
        queryKey: ["client-contract-detail", contractId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["client-contract-milestones", contractId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["milestone-detail", contractId],
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      let errorMessage = t("saveFailed");
      if (error instanceof ApiFail) {
        const errResp = error.response as unknown as Record<string, unknown>;
        if (typeof errResp?.message === "string") {
          errorMessage = errResp.message;
        } else if (
          typeof errResp?.error === "object" &&
          errResp.error !== null &&
          "message" in errResp.error
        ) {
          errorMessage = String((errResp.error as { message: string }).message);
        }
      }
      toastError({ message: errorMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-md"
      >
        <div>
          <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2.5 text-[#0069D3] dark:text-[#388efa]">
              <div className="flex size-9 items-center justify-center rounded-none bg-[#0069D3]/10 dark:bg-[#388efa]/10">
                <Flag className="size-4" />
              </div>
              <div>
                <SheetTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {milestoneToEdit ? t("titleEdit") : t("titleNew")}
                </SheetTitle>
                <SheetDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {milestoneToEdit ? t("descEdit") : t("descNew")}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <form id="manage-milestone-form" onSubmit={handleSubmit} className="space-y-4 pt-4">
            {/* Milestone Title */}
            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("fieldTitle")} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("titlePlaceholder")}
                className="mt-1.5 w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-3 py-2 text-xs text-[#090a0c] placeholder:text-[#686c72]/70 focus:border-[#0069D3] focus:outline-hidden dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
              />
            </div>

            {/* Amount */}
            <div>
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("fieldAmount")} <span className="text-rose-500">*</span>
                </label>
                <span className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("available", {
                    amount: `$${maxAvailable.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                  })}
                </span>
              </div>
              <div className="relative mt-1.5">
                <DollarSign className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#686c72] dark:text-[#9a9fa5]" />
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  disabled={isAmountLocked}
                  value={amount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    let val = e.target.value.replace(/[^\d.]/g, "");
                    if (/^0\d/.test(val)) {
                      val = val.replace(/^0+/, "");
                      if (val === "") val = "0";
                    }
                    setAmount(val);
                  }}
                  placeholder="0.00"
                  className="w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] py-2 pr-3 pl-9 font-mono text-xs text-[#090a0c] focus:border-[#0069D3] focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
                />
              </div>
              {isAmountLocked && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                  {t("amountLockedHint")}
                </p>
              )}
            </div>

            {/* Due Date */}
            <div>
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("fieldDueDate")} <span className="text-rose-500">*</span>
                </label>
                {contractEndDateStr && (
                  <span className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("maxDate", { date: contractEndDateStr })}
                  </span>
                )}
              </div>
              <input
                type="date"
                required
                min={todayStr}
                max={contractEndDateStr || undefined}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`mt-1.5 w-full rounded-none border bg-[#ffffff] px-3 py-2 font-mono text-xs text-[#090a0c] focus:border-[#0069D3] focus:outline-hidden dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa] ${
                  contractEndDateStr && dueDate && dueDate > contractEndDateStr
                    ? "border-rose-500 text-rose-600 dark:text-rose-400"
                    : "border-[#090a0c]/15 dark:border-white/12"
                }`}
              />
              {!contractExpiresAt ? (
                <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                  {t("contractEndDateRequired")}
                </p>
              ) : contractEndDateStr && dueDate && dueDate > contractEndDateStr ? (
                <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                  {t("dueDateExceedsContract", { date: contractEndDateStr })}
                </p>
              ) : null}
            </div>

            {/* Description */}
            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("fieldDescription")}
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("descriptionPlaceholder")}
                className="mt-1.5 w-full resize-none rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-3 text-xs leading-relaxed text-[#090a0c] placeholder:text-[#686c72]/70 focus:border-[#0069D3] focus:outline-hidden dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
              />
            </div>
          </form>
        </div>

        <SheetFooter className="flex items-center justify-end gap-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="h-8 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
          >
            {tCommon("cancel")}
          </Button>
          {hasPermission && (
            <Button
              type="submit"
              form="manage-milestone-form"
              disabled={isSubmitting}
              className="h-8 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              {isSubmitting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {milestoneToEdit ? t("updateAction") : t("addAction")}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
