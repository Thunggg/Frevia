"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { CheckCircle2, CreditCard, ExternalLink, Loader2, ShieldCheck } from "@/components/icons";
import { Zap } from "lucide-react";
import { useActionPermission } from "@/hooks/use-action-permission";
import { paymentApiRequest } from "@/apiRequests/payment";
import { ApiFail } from "@/lib/http";
import type { ContractDetailType } from "@shared/types";

interface FundContractHoldSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: ContractDetailType;
  initialMilestoneId?: number;
  onSuccess?: () => void;
}

export function FundContractHoldSheet({
  open,
  onOpenChange,
  contract,
  initialMilestoneId,
  onSuccess,
}: FundContractHoldSheetProps) {
  const t = useTranslations("contractWorkspace.fundHold");
  const tCommon = useTranslations("common");
  const pendingMilestones = useMemo(
    () =>
      (contract.milestones ?? []).filter(
        (m) => (m.paymentStatus || "PENDING") === "PENDING",
      ),
    [contract.milestones],
  );

  const { can } = useActionPermission();
  const canCreateHoldIntent = can(
    "POST",
    "/api/payments/contracts/:contractId/fund-hold/intent",
  );

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedPmId, setSelectedPmId] = useState<string>("");

  const { data: savedCardsData } = useQuery({
    queryKey: ["saved-payment-methods"],
    queryFn: async () => {
      const res = await paymentApiRequest.getSavedPaymentMethods();
      return res.data;
    },
    enabled: open,
  });

  const savedCards = savedCardsData?.paymentMethods || [];
  const defaultCard =
    savedCards.find((card) => card.isDefault) || savedCards[0];
  const activeCard =
    savedCards.find((card) => card.id === (selectedPmId || defaultCard?.id)) ||
    defaultCard;

  useEffect(() => {
    if (!open) return;
    if (
      initialMilestoneId &&
      pendingMilestones.some((m) => m.id === initialMilestoneId)
    ) {
      setSelectedIds([initialMilestoneId]);
      return;
    }
    if (pendingMilestones.length > 0 && pendingMilestones[0]) {
      setSelectedIds([pendingMilestones[0].id]);
    } else {
      setSelectedIds([]);
    }
  }, [open, initialMilestoneId, pendingMilestones]);

  const milestonesSubtotal = useMemo(
    () =>
      Math.round(
        pendingMilestones
          .filter((m) => selectedIds.includes(m.id))
          .reduce((sum, m) => sum + Number(m.amount || 0), 0) * 100,
      ) / 100,
    [pendingMilestones, selectedIds],
  );

  const clientFeeAmount = useMemo(
    () => Math.round(Number(contract.totalAmount || 0) * 0.03 * 100) / 100,
    [contract.totalAmount],
  );

  const totalHoldAmount =
    Math.round((milestonesSubtotal + clientFeeAmount) * 100) / 100;

  const toggleMilestone = (milestoneId: number) => {
    setSelectedIds((prev) =>
      prev.includes(milestoneId)
        ? prev.filter((id) => id !== milestoneId)
        : [...prev, milestoneId],
    );
  };

  const selectAllPending = () => {
    setSelectedIds(pendingMilestones.map((m) => m.id));
  };

  const selectFirstOnly = () => {
    if (pendingMilestones[0]) {
      setSelectedIds([pendingMilestones[0].id]);
    }
  };

  const formatMoney = (value: number) =>
    `$${value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleAuthorizeHold = async () => {
    if (selectedIds.length === 0) {
      toastError({
        message: t("selectAtLeastOne"),
      });
      return;
    }

    setIsRedirecting(true);
    try {
      const returnUrl = window.location.href;
      const response = await paymentApiRequest.createContractHoldIntent(
        contract.id,
        selectedIds,
        undefined,
        returnUrl,
      );
      const data = response.data;
      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      toastError({
        message: t("checkoutInitFailed"),
      });
      setIsRedirecting(false);
    } catch (error) {
      let errorMessage = t("initFailed");
      if (error instanceof ApiFail) {
        const resp = error.response as unknown as Record<string, unknown>;
        if (Array.isArray(resp?.message) && resp.message[0]?.message) {
          errorMessage = String(resp.message[0].message);
        } else if (typeof resp?.message === "string") {
          errorMessage = resp.message;
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }
      toastError({ message: errorMessage });
      setIsRedirecting(false);
    }
  };

  const handleAuthorizeWithSavedCard = async (pmId?: string) => {
    if (selectedIds.length === 0) {
      toastError({ message: t("selectAtLeastOne") });
      return;
    }
    const cardId = pmId || activeCard?.id;
    if (!cardId) {
      void handleAuthorizeHold();
      return;
    }

    setIsRedirecting(true);
    try {
      const returnUrl = window.location.href;
      const response = await paymentApiRequest.createContractHoldIntent(
        contract.id,
        selectedIds,
        cardId,
        returnUrl,
      );
      const data = response.data;
      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      toastSuccess({
        message: t("holdAuthorizedToast"),
      });
      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      let errorMessage = t("initFailed");
      if (error instanceof ApiFail) {
        const resp = error.response as unknown as Record<string, unknown>;
        if (Array.isArray(resp?.message) && resp.message[0]?.message) {
          errorMessage = String(resp.message[0].message);
        } else if (typeof resp?.message === "string") {
          errorMessage = resp.message;
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }
      toastError({ message: errorMessage });
      // Fallback to Checkout
      await handleAuthorizeHold();
    } finally {
      setIsRedirecting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="z-50 flex w-full flex-col justify-between overflow-y-auto border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-lg"
      >
        <div className="space-y-5">
          <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-4 dark:border-white/10">
            <div className="flex items-center gap-2 text-[#0069D3] dark:text-[#388efa]">
              <div className="flex size-9 items-center justify-center rounded-none bg-[#0069D3]/10 dark:bg-[#388efa]/10">
                <ShieldCheck className="size-5" />
              </div>
              <SheetTitle className="text-lg font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("title")}
              </SheetTitle>
            </div>
            <SheetDescription className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("description")}
            </SheetDescription>
          </SheetHeader>

          {/* Quick Selection Buttons */}
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
              {t("selectMilestones", {
                selected: selectedIds.length,
                total: pendingMilestones.length,
              })}
            </span>
            <div className="flex gap-2 font-mono text-[11px]">
              <button
                type="button"
                onClick={selectFirstOnly}
                className="cursor-pointer font-medium text-[#0069D3] hover:underline dark:text-[#388efa]"
              >
                {t("firstOnly")}
              </button>
              <span className="text-[#686c72] dark:text-[#9a9fa5]">•</span>
              <button
                type="button"
                onClick={selectAllPending}
                className="cursor-pointer font-medium text-[#0069D3] hover:underline dark:text-[#388efa]"
              >
                {t("selectAll")}
              </button>
            </div>
          </div>

          {/* Milestone checklist */}
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {pendingMilestones.map((m, index) => {
              const checked = selectedIds.includes(m.id);
              return (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-center justify-between rounded-none border p-3 transition-colors ${
                    checked
                      ? "border-[#0069D3] bg-[#0069D3]/5 dark:border-[#388efa] dark:bg-[#388efa]/10"
                      : "border-[#090a0c]/15 bg-[#ffffff] hover:bg-[#f4f5f7] dark:border-white/12 dark:bg-[#1a1d21] dark:hover:bg-[#23272c]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleMilestone(m.id)}
                      className="rounded-none data-[state=checked]:border-[#0069D3] data-[state=checked]:bg-[#0069D3]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                        {m.title}
                      </p>
                      <p className="font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                        {t("milestoneIndex", { index: index + 1 })}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                    {formatMoney(Number(m.amount || 0))}
                  </span>
                </label>
              );
            })}
          </div>

          {/* Financial Breakdown */}
          <div className="space-y-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 text-xs dark:border-white/10 dark:bg-[#1a1d21]">
            <div className="flex justify-between text-[#686c72] dark:text-[#9a9fa5]">
              <span>{t("selectedMilestones", { count: selectedIds.length })}</span>
              <span className="font-mono text-[#090a0c] dark:text-[#f0f2f5]">
                {formatMoney(milestonesSubtotal)}
              </span>
            </div>
            <div className="flex justify-between text-[#686c72] dark:text-[#9a9fa5]">
              <span className="flex items-center gap-1">
                {t("clientPlatformFee")}
              </span>
              <span className="font-mono text-[#090a0c] dark:text-[#f0f2f5]">
                {formatMoney(clientFeeAmount)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#090a0c]/12 pt-2 text-sm font-bold dark:border-white/10">
              <span className="text-[#090a0c] dark:text-[#f0f2f5]">{t("totalHold")}</span>
              <span className="font-mono text-[#0069D3] dark:text-[#388efa]">
                {formatMoney(totalHoldAmount)}
              </span>
            </div>
          </div>

          {/* Authorization Explanation */}
          <div className="flex gap-2.5 rounded-none border border-[#0069D3]/25 bg-[#0069D3]/5 p-3.5 text-[11px] leading-relaxed text-[#4b5563] dark:border-[#388efa]/25 dark:bg-[#388efa]/10 dark:text-[#c7ccd2]">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0069D3] dark:text-[#388efa]" />
            <div>
              <p className="mb-0.5 font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("stripeExplainTitle")}
              </p>
              <p>{t("stripeExplainBody")}</p>
            </div>
          </div>

          {/* Saved Card Option if available */}
          {savedCards.length > 0 && (
            <div className="space-y-2 pt-2">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                Saved Payment Method
              </span>
              <div className="flex flex-col gap-2">
                {savedCards.map((card) => {
                  const isSelected =
                    (selectedPmId || defaultCard?.id) === card.id;
                  return (
                    <div
                      key={card.id}
                      onClick={() => setSelectedPmId(card.id)}
                      className={`flex cursor-pointer items-center justify-between rounded-none border p-3 text-xs transition-colors ${
                        isSelected
                          ? "border-[#0069D3] bg-[#0069D3]/5 dark:border-[#388efa] dark:bg-[#388efa]/10"
                          : "border-[#090a0c]/15 hover:border-[#090a0c]/35 dark:border-white/12 dark:hover:border-white/30"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <CreditCard className="size-4 text-[#0069D3] dark:text-[#388efa]" />
                        <span className="font-mono font-medium uppercase text-[#090a0c] dark:text-[#f0f2f5]">
                          {card.brand} •••• {card.last4}
                        </span>
                        <span className="font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                          {String(card.expMonth).padStart(2, "0")}/
                          {card.expYear}
                        </span>
                        {card.isDefault && (
                          <span className="rounded-none border border-[#0069d3]/30 bg-[#0069D3]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[#0069D3] dark:text-[#388efa]">
                            Default
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#0069D3] dark:text-[#388efa]">
                        {isSelected ? "Selected" : "Select"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <SheetFooter className="flex-wrap gap-2 border-t border-[#090a0c]/12 pt-6 dark:border-white/10 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isRedirecting}
            className="cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
          >
            {tCommon("cancel")}
          </Button>
          {canCreateHoldIntent && (
            <>
              {savedCards.length > 0 ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAuthorizeHold}
                    disabled={isRedirecting || selectedIds.length === 0}
                    className="cursor-pointer gap-1.5 rounded-none border-[#090a0c]/15 px-4 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
                  >
                    <ExternalLink className="size-3.5" />
                    Stripe Checkout
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setIsConfirmOpen(true)}
                    disabled={isRedirecting || selectedIds.length === 0}
                    className="cursor-pointer gap-1.5 rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                  >
                    {isRedirecting ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Zap className="size-3.5 text-amber-400" />
                    )}
                    {t("payWithSavedCard", {
                      amount: formatMoney(totalHoldAmount),
                    })}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={handleAuthorizeHold}
                  disabled={isRedirecting || selectedIds.length === 0}
                  className="cursor-pointer gap-1.5 rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                >
                  {isRedirecting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="size-3.5" />
                  )}
                  {t("proceedCheckout", {
                    amount: formatMoney(totalHoldAmount),
                  })}
                </Button>
              )}
            </>
          )}
        </SheetFooter>
      </SheetContent>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmHoldTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmHoldDesc", {
                amount: formatMoney(totalHoldAmount),
                brand: (activeCard?.brand || "CARD").toUpperCase(),
                last4: activeCard?.last4 || "****",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isRedirecting}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isRedirecting}
              onClick={(e) => {
                e.preventDefault();
                setIsConfirmOpen(false);
                void handleAuthorizeWithSavedCard(activeCard?.id);
              }}
              className="rounded-none bg-[#0069D3] font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-[#0055b3] dark:bg-[#388efa] dark:text-[#090a0c]"
            >
              {isRedirecting ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              {t("confirmHoldButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
}
