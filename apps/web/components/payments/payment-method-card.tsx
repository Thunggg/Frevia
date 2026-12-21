"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@repo/ui/components/shadcn/button";
import { Badge } from "@repo/ui/components/shadcn/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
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
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useMe } from "@/hooks/use-auth";
import { paymentApiRequest } from "@/apiRequests/payment";
import type { SavedPaymentMethodType } from "@shared/types";
import { VirtualPaymentCardSkeleton } from "./payments-skeleton";

function CardBrandMark({ brand }: { brand: string }) {
  const normalized = brand.trim().toLowerCase();

  if (normalized === "visa") {
    return (
      <span className="text-[22px] font-black italic tracking-tight text-white leading-none select-none">
        VISA
      </span>
    );
  }

  if (normalized === "mastercard") {
    return (
      <span
        className="inline-flex items-center select-none"
        aria-label="Mastercard"
      >
        <span className="size-5 rounded-full bg-white/80" />
        <span className="-ml-2 size-5 rounded-full bg-white/45" />
      </span>
    );
  }

  const label =
    normalized === "amex"
      ? "AMEX"
      : normalized === "jcb"
        ? "JCB"
        : normalized === "discover"
          ? "DISCOVER"
          : normalized.toUpperCase() || "CARD";

  return (
    <span className="text-base font-bold italic tracking-wider text-white leading-none select-none">
      {label}
    </span>
  );
}

/**
 * Displays the client's saved payment card as a sleek matte-black virtual card
 * and provides full interactive wallet management (Set Default, Remove Card).
 */
export function PaymentMethodCard() {
  const t = useTranslations("payments.card");
  const queryClient = useQueryClient();
  const { can } = useActionPermission();
  const canGetPaymentMethods = can("GET", "/api/payments/payment-methods");
  const { data: me } = useMe();

  const [isManageOpen, setIsManageOpen] = useState(false);
  const [cardToDelete, setCardToDelete] = useState<SavedPaymentMethodType | null>(null);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: savedMethodsData, isLoading } = useQuery({
    queryKey: ["saved-payment-methods"],
    queryFn: async () => {
      const res = await paymentApiRequest.getSavedPaymentMethods();
      return res.data;
    },
    enabled: canGetPaymentMethods,
  });

  const paymentMethods: SavedPaymentMethodType[] =
    savedMethodsData?.paymentMethods ?? [];
  const defaultCard =
    paymentMethods.find((pm) => pm.isDefault) ?? paymentMethods[0];

  if (!canGetPaymentMethods) {
    return null;
  }

  const handleSetDefault = async (paymentMethodId: string) => {
    try {
      setSettingDefaultId(paymentMethodId);
      await paymentApiRequest.setDefaultPaymentMethod(paymentMethodId);
      toastSuccess({
        message: t("defaultUpdatedSuccess"),
      });
      await queryClient.invalidateQueries({
        queryKey: ["saved-payment-methods"],
      });
    } catch {
      toastError({
        message: t("actionFailed"),
      });
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleRemove = async () => {
    if (!cardToDelete) return;
    try {
      setIsDeleting(true);
      await paymentApiRequest.removePaymentMethod(cardToDelete.id);
      toastSuccess({
        message: t("removeSuccess"),
      });
      setCardToDelete(null);
      await queryClient.invalidateQueries({
        queryKey: ["saved-payment-methods"],
      });
    } catch {
      toastError({
        message: t("actionFailed"),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const cardholderName =
    defaultCard?.cardholderName?.trim() ||
    me?.profile?.displayName?.trim() ||
    me?.email?.split("@")[0] ||
    t("defaultCardholder");

  const formattedExpiry = defaultCard
    ? `${String(defaultCard.expMonth).padStart(2, "0")}/${String(defaultCard.expYear).slice(-2)}`
    : null;

  return (
    <div className="flex h-full flex-col justify-between gap-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
          {t("title")}
        </h3>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.04em] text-[#686c72] dark:text-[#9a9fa5]">
          <ShieldCheck className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
          {t("securedByStripe")}
        </span>
      </div>

      {isLoading ? (
        <VirtualPaymentCardSkeleton />
      ) : defaultCard ? (
        <div className="relative flex min-h-[188px] w-full flex-col justify-between overflow-hidden rounded-none border border-white/15 bg-[#090a0c] p-5 text-white">
          {/* Subtle diagonal matte sheen matching the reference card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_18%_12%,rgba(255,255,255,0.1)_0%,rgba(255,255,255,0.02)_45%,transparent_72%)]"
          />

          {/* Top Row */}
          <div className="relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-white/90">
                {t("virtualCard")}
              </span>
              {defaultCard.isDefault && (
                <span className="inline-flex items-center gap-1 rounded-none border border-[#388efa]/40 bg-[#388efa]/20 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-blue-200">
                  <Check className="size-2.5" />
                  {t("defaultBadge")}
                </span>
              )}
            </div>
            {formattedExpiry && (
              <span className="font-mono text-xs tabular-nums text-white/60">
                {formattedExpiry}
              </span>
            )}
          </div>

          {/* Middle: Masked Card Number */}
          <div className="relative my-3">
            <p className="font-mono text-[15px] tracking-[0.2em] tabular-nums text-white/95 sm:text-[17px]">
              •••• &nbsp;•••• &nbsp;•••• &nbsp;{defaultCard.last4}
            </p>
          </div>

          {/* Bottom Row: Cardholder Name & Brand Mark */}
          <div className="relative flex items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="mb-0.5 block font-mono text-[10px] uppercase tracking-[0.06em] text-white/45">
                {t("nameLabel")}
              </span>
              <p className="truncate text-sm font-normal tracking-wide text-white/95">
                {cardholderName}
              </p>
            </div>
            <div className="shrink-0 pb-0.5">
              <CardBrandMark brand={defaultCard.brand} />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex min-h-[188px] w-full flex-col justify-between overflow-hidden rounded-none border border-white/15 bg-[#090a0c] p-5 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_18%_12%,rgba(255,255,255,0.08)_0%,transparent_65%)]"
          />

          <div className="relative flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-white/75">
              {t("virtualCard")}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-white/45">{t("noCardSaved")}</span>
          </div>

          <div className="relative my-3">
            <p className="font-mono text-[15px] tracking-[0.2em] tabular-nums text-white/35 sm:text-[17px]">
              •••• &nbsp;•••• &nbsp;•••• &nbsp;••••
            </p>
          </div>

          <div className="relative flex items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="mb-0.5 block font-mono text-[10px] uppercase tracking-[0.06em] text-white/40">
                {t("nameLabel")}
              </span>
              <p className="truncate text-xs text-white/60">
                {t("savedAutomaticallyHint")}
              </p>
            </div>
            <span className="shrink-0 text-lg leading-none font-black tracking-tight text-white/25 italic select-none">
              VISA
            </span>
          </div>
        </div>
      )}

      {/* Interactive Wallet Management Bar */}
      {paymentMethods.length > 0 && (
        <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-2.5 dark:border-white/10">
          <div className="flex items-center gap-1.5 font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
            <span className="font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">{paymentMethods.length}</span>
            <span>{paymentMethods.length > 1 ? "cards saved" : "card saved"}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 cursor-pointer gap-1.5 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            onClick={() => setIsManageOpen(true)}
          >
            <CreditCard className="size-3.5" />
            {t("manageCards")}
          </Button>
        </div>
      )}

      {/* Manage Saved Payment Methods Dialog */}
      <Dialog open={isManageOpen} onOpenChange={setIsManageOpen}>
        <DialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416] sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em]">
              {t("manageDialogTitle")}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("manageDialogDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] space-y-3 overflow-y-auto py-2">
            {paymentMethods.map((card) => {
              const isDefault = card.isDefault;
              const isUpdating = settingDefaultId === card.id;

              return (
                <div
                  key={card.id}
                  className={`flex flex-col justify-between gap-3 rounded-none border p-3.5 transition-colors sm:flex-row sm:items-center ${
                    isDefault
                      ? "border-[#0069d3]/50 bg-[#0069d3]/5 dark:border-[#388efa]/50 dark:bg-[#388efa]/10"
                      : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-none bg-[#090a0c] p-1 text-xs font-bold text-white">
                      <CardBrandMark brand={card.brand} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold tracking-wider tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                          •••• {card.last4}
                        </span>
                        {isDefault && (
                          <Badge
                            variant="default"
                            className="h-4 rounded-none bg-[#0069d3] px-1.5 font-mono text-[10px] font-normal uppercase tracking-[0.04em] dark:bg-[#388efa] dark:text-[#090a0c]"
                          >
                            {t("defaultBadge")}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                        Expires {String(card.expMonth).padStart(2, "0")}/
                        {String(card.expYear).slice(-2)}
                        {card.cardholderName ? ` • ${card.cardholderName}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {!isDefault && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 cursor-pointer rounded-none border-[#0069d3]/30 font-mono text-[11px] uppercase tracking-[0.04em] text-[#0069d3] hover:bg-[#0069d3]/10 dark:border-[#388efa]/30 dark:text-[#388efa]"
                        disabled={isUpdating}
                        onClick={() => handleSetDefault(card.id)}
                      >
                        {isUpdating ? (
                          <Loader2 className="mr-1 size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-1 size-3.5" />
                        )}
                        {t("setDefault")}
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 rounded-none text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setCardToDelete(card)}
                      aria-label={t("removeCard")}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Removing a Payment Method */}
      <AlertDialog
        open={!!cardToDelete}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setCardToDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <div className="flex items-center gap-2.5 text-destructive">
              <div className="flex size-9 items-center justify-center rounded-none border border-destructive/30 bg-destructive/10">
                <Trash2 className="size-4 text-destructive" />
              </div>
              <AlertDialogTitle className="text-base">
                {t("removeDialogTitle")}
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="pt-2 text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {cardToDelete
                ? t("removeDialogDesc", {
                    brand: cardToDelete.brand.toUpperCase(),
                    last4: cardToDelete.last4,
                  })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel
              disabled={isDeleting}
              className="h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                handleRemove();
              }}
              className="h-9 rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  {t("removing")}
                </>
              ) : (
                t("removeConfirm")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
