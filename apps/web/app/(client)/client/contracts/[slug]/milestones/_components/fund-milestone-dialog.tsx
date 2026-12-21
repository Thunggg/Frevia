"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Zap,
} from "lucide-react";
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
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { paymentApiRequest } from "@/apiRequests/payment";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import type { MilestoneType } from "@shared/types";

interface FundMilestoneDialogProps {
  contractId: number;
  milestone: MilestoneType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function FundMilestoneDialog({
  contractId,
  milestone,
  open,
  onOpenChange,
  onSuccess,
}: FundMilestoneDialogProps) {
  const queryClient = useQueryClient();
  const t = useTranslations("milestoneWorkspace.fundDialog");
  const tCommon = useTranslations("common");
  const { can } = useActionPermission();
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPmId, setSelectedPmId] = useState<string>("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const canFundSavedCard = can("POST", "/api/payments/contracts/:contractId/milestones/:milestoneId/fund/saved-card");
  const canFundCheckout = can("POST", "/api/payments/contracts/:contractId/milestones/:milestoneId/fund/checkout-session");
  const hasAnyFundPermission = canFundSavedCard || canFundCheckout;

  const { data: savedCardsData } = useQuery({
    queryKey: ["saved-payment-methods"],
    queryFn: async () => {
      const res = await paymentApiRequest.getSavedPaymentMethods();
      return res.data;
    },
    enabled: open,
  });

  const savedCards = savedCardsData?.paymentMethods || [];
  const defaultCard = savedCards.find((card) => card.isDefault) || savedCards[0];
  const activeCard =
    savedCards.find((card) => card.id === (selectedPmId || defaultCard?.id)) ||
    defaultCard;

  if (!milestone) return null;

  const milestoneAmount = Number(milestone.amount) || 0;

  const handlePaySavedCard = async (pmId?: string) => {
    setIsProcessing(true);
    try {
      await paymentApiRequest.fundMilestoneWithSavedCard(
        contractId,
        milestone.id,
        pmId || selectedPmId || defaultCard?.id,
      );
      toastSuccess({
        message: t("fundedToast", {
          amount: `$${milestoneAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
          title: milestone.title,
        }),
      });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["client-contract-milestones", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-contract-detail", contractId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["milestone-detail", contractId, milestone.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["saved-payment-methods"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-transactions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["freelancer-transactions"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["transactions-summary"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["transactions"],
        }),
      ]);

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("savedCardFailed"),
      });
      // Fallback to Stripe Checkout
      await handleStripeCheckout();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStripeCheckout = async () => {
    setIsProcessing(true);
    try {
      const res =
        await paymentApiRequest.createMilestoneFundCheckoutSession(
          contractId,
          milestone.id,
        );
      if (res.data?.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      }
    } catch (error) {
      toastError({
        message:
          error instanceof ApiFail
            ? error.response.error.message
            : t("checkoutFailed"),
      });
      setIsProcessing(false);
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
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <SheetTitle className="text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("title")}
                </SheetTitle>
                <SheetDescription className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {t("description")}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="space-y-4 pt-4">
            {/* Milestone Info Card */}
            <div className="space-y-1.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3.5 text-xs dark:border-white/10 dark:bg-[#1a1d21]">
              <div className="flex items-center justify-between">
                <span className="text-[#686c72] dark:text-[#9a9fa5]">{t("milestoneLabel")}</span>
                <span className="max-w-[220px] truncate font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {milestone.title}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#686c72] dark:text-[#9a9fa5]">{t("depositAmount")}</span>
                <span className="font-mono text-sm font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                  $
                  {milestoneAmount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-1 text-[11px] dark:border-white/10">
                <span className="text-[#686c72] dark:text-[#9a9fa5]">{t("clientFee")}</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {t("feeCovered")}
                </span>
              </div>
            </div>

            {/* Permission Warning if not allowed to fund */}
            {!hasAnyFundPermission && (
              <div className="space-y-1 rounded-none border border-amber-500/30 bg-amber-50/60 p-4 text-center text-xs dark:border-amber-900/40 dark:bg-amber-950/20">
                <span className="block font-semibold text-amber-800 dark:text-amber-300">
                  {t("noPermissionTitle")}
                </span>
                <span className="block text-[#686c72] dark:text-[#9a9fa5]">
                  {t("noPermissionDesc")}
                </span>
              </div>
            )}

            {/* 1-Click Saved Card Option if available */}
            {savedCards.length > 0 && canFundSavedCard && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
                    {t("quickPay")}
                  </span>
                  <Link
                    href="/client/payments"
                    className="font-mono text-[11px] font-medium text-[#0069D3] hover:underline dark:text-[#388efa]"
                  >
                    {t("billingPayments")}
                  </Link>
                </div>
                <div className="space-y-2">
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
                              {t("defaultBadge")}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#0069D3] dark:text-[#388efa]">
                          {isSelected ? t("selected") : t("choose")}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setIsConfirmOpen(true)}
                  className="h-9 w-full cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                >
                  {isProcessing ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Zap className="mr-2 size-4 text-amber-400" />
                  )}
                  {t("payOneClick", {
                    amount: `$${milestoneAmount.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}`,
                  })}
                </Button>
              </div>
            )}

            {/* Fallback Stripe Checkout */}
            {canFundCheckout && (
              <div className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isProcessing}
                  onClick={() => void handleStripeCheckout()}
                  className="h-9 w-full cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21]"
                >
                  {isProcessing && savedCards.length === 0 ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Lock className="mr-2 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                  )}
                  {savedCards.length > 0
                    ? t("payAnotherCard")
                    : t("depositViaStripe", {
                        amount: `$${milestoneAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                      })}
                </Button>
              </div>
            )}
          </div>
        </div>

        <SheetFooter className="flex items-center justify-end border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isProcessing}
            className="h-8 cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
          >
            {tCommon("cancel")}
          </Button>
        </SheetFooter>
      </SheetContent>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmDesc", {
                amount: `$${milestoneAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                brand: (activeCard?.brand || "CARD").toUpperCase(),
                last4: activeCard?.last4 || "****",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isProcessing}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isProcessing}
              onClick={(e) => {
                e.preventDefault();
                setIsConfirmOpen(false);
                void handlePaySavedCard(activeCard?.id);
              }}
              className="rounded-none bg-[#0069D3] font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-[#0055b3] dark:bg-[#388efa] dark:text-[#090a0c]"
            >
              {isProcessing ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              {t("confirmButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
}
