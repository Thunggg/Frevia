"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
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
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { DollarSign, FileText, Loader2 } from "@/components/icons";
import { contractApiRequest } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import {
  getTodayDateInputValue,
  toDateInputValue,
  toEndOfDayIso,
} from "@/lib/format";
import type { ContractDetailType } from "@shared/types";

interface EditContractSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: ContractDetailType;
  minAllowedAmount?: number;
  onSuccess?: () => void;
}

export function EditContractSheet({
  open,
  onOpenChange,
  contract,
  minAllowedAmount = 0,
  onSuccess,
}: EditContractSheetProps) {
  const queryClient = useQueryClient();
  const t = useTranslations("editContract");
  const tExtra = useTranslations("contractWorkspace.editExtra");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { can } = useActionPermission();
  const canUpdateContract = can("PATCH", "/api/contracts/:id");
  const [totalAmount, setTotalAmount] = useState<number | string>(
    contract.totalAmount ? String(Number(contract.totalAmount)) : "",
  );
  const [terms, setTerms] = useState<string>(contract.terms || "");
  const [expiresAt, setExpiresAt] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayStr = getTodayDateInputValue();
  const maxMilestoneDateStr = (contract.milestones ?? []).reduce((max, m) => {
    const val = toDateInputValue(m.dueDate);
    return val && val > max ? val : max;
  }, "");
  const minExpiresDateStr =
    maxMilestoneDateStr && maxMilestoneDateStr > todayStr
      ? maxMilestoneDateStr
      : todayStr;

  useEffect(() => {
    if (open) {
      setTotalAmount(contract.totalAmount ? String(Number(contract.totalAmount)) : "");
      setTerms(contract.terms || "");
      setExpiresAt(toDateInputValue(contract.expiresAt));
    }
  }, [open, contract]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdateContract) return;

    const parsedTotalAmount =
      typeof totalAmount === "number" ? totalAmount : parseFloat(totalAmount);
    if (isNaN(parsedTotalAmount) || parsedTotalAmount <= 0) {
      toastError({ message: t("amountRequired") });
      return;
    }

    if (minAllowedAmount > 0 && parsedTotalAmount < minAllowedAmount) {
      toastError({
        message: t("belowMilestones", {
          amount: format.number(minAllowedAmount),
        }),
      });
      return;
    }

    if (!expiresAt) {
      toastError({ message: tExtra("endDateRequired") });
      return;
    }

    if (expiresAt < todayStr) {
      toastError({ message: tExtra("endDatePast") });
      return;
    }

    if (maxMilestoneDateStr && expiresAt < maxMilestoneDateStr) {
      toastError({
        message: tExtra("endDateBeforeMilestone", {
          date: maxMilestoneDateStr,
        }),
      });
      return;
    }

    const isBudgetLocked =
      Boolean(contract.holdPaymentIntentId) ||
      contract.status !== "AWAITING_PAYMENT";
    setIsSubmitting(true);
    try {
      const payload: {
        totalAmount?: number;
        terms?: string;
        expiresAt?: string;
      } = {
        expiresAt: toEndOfDayIso(expiresAt),
      };

      if (!isBudgetLocked) {
        payload.totalAmount = parsedTotalAmount;
      }

      if (terms.trim()) {
        payload.terms = terms.trim();
      }

      await contractApiRequest.update(contract.id, payload);

      toastSuccess({ message: t("updated") });
      await queryClient.invalidateQueries({
        queryKey: ["client-contract-detail", contract.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["contracts-list"],
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      let errorMessage = t("updateFailed");
      if (error instanceof ApiFail) {
        const errResp = error.response as unknown as Record<string, unknown>;
        if (Array.isArray(errResp?.message)) {
          errorMessage = errResp.message
            .map((item: unknown) =>
              typeof item === "object" && item !== null && "message" in item
                ? String((item as { message: string }).message)
                : String(item),
            )
            .join(", ");
        } else if (typeof errResp?.message === "string") {
          errorMessage = errResp.message;
        } else if (
          typeof errResp?.error === "object" &&
          errResp.error !== null &&
          "message" in errResp.error
        ) {
          errorMessage = String((errResp.error as { message: string }).message);
        } else if (typeof errResp?.error === "string") {
          errorMessage = errResp.error;
        } else if (error.message) {
          errorMessage = error.message;
        }
      }
      toastError({ message: errorMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canUpdateContract) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-lg md:max-w-xl"
      >
        <div>
          <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2 text-[#0069D3] dark:text-[#388efa]">
              <div className="flex size-9 items-center justify-center rounded-none bg-[#0069D3]/10 dark:bg-[#388efa]/10">
                <FileText className="size-5" />
              </div>
              <SheetTitle className="text-lg font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("title")}
              </SheetTitle>
            </div>
            <SheetDescription className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("description")}
            </SheetDescription>
          </SheetHeader>

          <form id="edit-contract-form" onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Total Budget */}
            <div>
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("totalBudget")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                {minAllowedAmount > 0 && (
                  <span className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("minRequired", {
                      amount: format.number(minAllowedAmount),
                    })}
                  </span>
                )}
              </div>
              <div className="relative mt-1.5">
                <DollarSign className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#686c72] dark:text-[#9a9fa5]" />
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  disabled={
                    Boolean(contract.holdPaymentIntentId) ||
                    contract.status !== "AWAITING_PAYMENT"
                  }
                  value={totalAmount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    let val = e.target.value.replace(/[^\d.]/g, "");
                    if (/^0\d/.test(val)) {
                      val = val.replace(/^0+/, "");
                      if (val === "") val = "0";
                    }
                    setTotalAmount(val);
                  }}
                  placeholder={t("amountPlaceholder")}
                  className="w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] py-2 pr-3 pl-9 font-mono text-sm text-[#090a0c] focus:border-[#0069D3] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
                />
              </div>
              {(Boolean(contract.holdPaymentIntentId) ||
                contract.status !== "AWAITING_PAYMENT") && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                  {tExtra("budgetLockedHint")}
                </p>
              )}
            </div>

            {/* Expiration Date */}
            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {tExtra("endDateLabel")} <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                min={minExpiresDateStr}
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="mt-1.5 w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-3 py-2 font-mono text-sm text-[#090a0c] focus:border-[#0069D3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:focus:border-[#388efa]"
              />
              {maxMilestoneDateStr && (
                <p className="mt-1 text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                  {tExtra("endDateMinHint", { date: maxMilestoneDateStr })}
                </p>
              )}
            </div>

            {/* Terms of Engagement */}
            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("termsLabel")}
              </label>
              <textarea
                rows={6}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                placeholder={t("termsPlaceholder")}
                className="mt-1.5 w-full resize-none rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-3 text-xs leading-relaxed text-[#090a0c] placeholder:text-[#686c72]/60 focus:border-[#0069D3] focus:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]/60 dark:focus:border-[#388efa]"
              />
            </div>
          </form>
        </div>

        <SheetFooter className="mt-8 flex items-center justify-end gap-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
          >
            {tCommon("cancel")}
          </Button>
          <Button
            type="submit"
            form="edit-contract-form"
            disabled={isSubmitting}
            className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            {isSubmitting ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : null}
            {t("save")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
