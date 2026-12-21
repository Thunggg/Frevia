"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { getStripe } from "@/lib/stripe";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { Lock, ShieldCheck } from "@/components/icons";
import { paymentApiRequest } from "@/apiRequests/payment";

function money(amount: number, currency: string = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount);
}

interface PaymentFormProps {
  amount: number;
  currency?: string;
  onSuccess: () => void;
  onClose: () => void;
}

function PaymentForm({
  amount,
  currency = "USD",
  onSuccess,
  onClose,
}: PaymentFormProps) {
  const t = useTranslations("payments.dialog");
  const queryClient = useQueryClient();
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

      if (result.error) {
        setErrorMessage(result.error.message || t("processingFailed"));
        toastError({
          message: result.error.message || t("cardProcessFailed"),
        });
      } else if (
        result.paymentIntent &&
        (result.paymentIntent.status === "requires_capture" ||
          result.paymentIntent.status === "succeeded" ||
          result.paymentIntent.status === "processing")
      ) {
        try {
          await paymentApiRequest.syncPaymentIntent(result.paymentIntent.id);
        } catch {
          // Non-blocking sync fallback
        }
        await queryClient.invalidateQueries({
          queryKey: ["saved-payment-methods"],
        });
        toastSuccess({
          message:
            result.paymentIntent.status === "requires_capture"
              ? t("holdConfirmedToast")
              : t("paymentSuccessToast"),
        });
        onSuccess();
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("unexpectedError");
      setErrorMessage(msg);
      toastError({
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pt-2">
      <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
        <div className="flex items-center justify-between border-b border-[#090a0c]/10 pb-2.5 text-xs text-[#686c72] dark:border-white/10 dark:text-[#9a9fa5]">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("amountDue")}</span>
          <span className="font-mono text-base font-bold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
            {money(amount, currency)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
          <ShieldCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{t("escrowNotice")}</span>
        </div>
      </div>

      <div className="space-y-2">
        <label className="block font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
          {t("paymentMethodLabel")}
        </label>
        <div className="min-h-[140px] rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-3 dark:border-white/12 dark:bg-[#090a0c]">
          <PaymentElement />
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-none border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.04em] text-[#686c72] dark:text-[#9a9fa5]">
          <Lock className="size-3" />
          <span>{t("encryptionBadge")}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={submitting}
            className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 px-4 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!stripe || submitting}
            className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            {submitting
              ? t("processing")
              : t("payAmount", { amount: money(amount, currency) })}
          </Button>
        </div>
      </div>
    </form>
  );
}

export interface StripePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  amount: number;
  currency?: string;
  clientSecret?: string;
  onSuccess: () => void;
}

export function StripePaymentDialog({
  open,
  onOpenChange,
  title,
  description,
  amount,
  currency = "USD",
  clientSecret,
  onSuccess,
}: StripePaymentDialogProps) {
  const t = useTranslations("payments.dialog");
  const stripePromise = getStripe();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl dark:border-white/12 dark:bg-[#121416] sm:max-w-md">
        <DialogHeader className="space-y-1 text-left">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/25 dark:bg-[#388efa]/15 dark:text-[#388efa]">
              <Lock className="size-3.5" />
            </div>
            <DialogTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em]">
              {title}
            </DialogTitle>
          </div>
          {description && (
            <DialogDescription className="pt-1 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>

        {clientSecret ? (
          <Elements
            stripe={stripePromise}
            options={{
              clientSecret,
              appearance: {
                theme: "stripe",
                variables: {
                  colorPrimary: "#0069D3",
                  borderRadius: "0px",
                  fontSizeBase: "14px",
                },
              },
            }}
          >
            <PaymentForm
              amount={amount}
              currency={currency}
              onSuccess={onSuccess}
              onClose={() => onOpenChange(false)}
            />
          </Elements>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
            <div className="size-5 animate-spin rounded-full border-2 border-[#0069d3] border-t-transparent" />
            <span>{t("preparingSession")}</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
