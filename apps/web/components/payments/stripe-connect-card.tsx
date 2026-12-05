"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Landmark,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@repo/ui/components/shadcn/button";
import { toastError } from "@repo/ui/components/shadcn/toast";
import { useActionPermission } from "@/hooks/use-action-permission";
import { paymentApiRequest } from "@/apiRequests/payment";
import { ApiFail } from "@/lib/http";
import type { StripeConnectStatusResponseType } from "@shared/types";

interface StripeConnectCardProps {
  returnPath: string;
}

/**
 * Stripe Express Connect status and onboarding card for Freelancer payouts.
 */
export function StripeConnectCard({ returnPath }: StripeConnectCardProps) {
  const t = useTranslations("payments.connect");
  const { can } = useActionPermission();
  const canGetConnectStatus = can("GET", "/api/payments/connect/status");
  const canCreateOnboardingLink = can(
    "POST",
    "/api/payments/connect/onboarding-link",
  );

  const [onboardingLoading, setOnboardingLoading] = useState(false);

  const {
    data: connectStatus,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<StripeConnectStatusResponseType>({
    queryKey: ["stripe-connect-status"],
    queryFn: async () => {
      const res = await paymentApiRequest.getConnectStatus();
      return res.data;
    },
    enabled: canGetConnectStatus,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const data = query.state.data;
      // Giới hạn tối đa 20 lần poll (khoảng 1 phút) để tránh gọi liên tục vô hạn
      if (query.state.dataUpdateCount >= 20) return false;
      return data?.isConnected && !data?.payoutsEnabled ? 3000 : false;
    },
  });

  const handleStartOnboarding = async () => {
    setOnboardingLoading(true);
    try {
      const returnUrl = `${window.location.origin}${returnPath}`;
      const res = await paymentApiRequest.getOnboardingLink(returnUrl);
      if (res.data?.onboardingUrl) {
        window.location.href = res.data.onboardingUrl;
      }
    } catch (err: unknown) {
      toastError({
        message:
          err instanceof ApiFail
            ? err.response.error.message
            : t("initFailed"),
      });
    } finally {
      setOnboardingLoading(false);
    }
  };

  const isVerified = Boolean(
    connectStatus?.isConnected && connectStatus?.payoutsEnabled,
  );
  const isPartiallyConnected = Boolean(
    connectStatus?.isConnected && !connectStatus?.payoutsEnabled,
  );

  if (!canGetConnectStatus) {
    return null;
  }

  return (
    <div className="flex h-full flex-col gap-3.5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
            {t("title")}
          </h3>
          {!isLoading && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${isVerified
                ? "text-[#0069d3] dark:text-[#34d399]"
                : isPartiallyConnected
                  ? "text-amber-600 dark:text-amber-300"
                  : "text-[#686c72] dark:text-[#9a9fa5]"
                }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {isVerified ? (
                  <>
                    <CheckCircle2 className="size-3.5 text-[#0069d3] dark:text-[#34d399]" />
                    <span>{t("verified")}</span>
                  </>
                ) : isPartiallyConnected ? (
                  <>
                    <AlertCircle className="size-3.5 text-amber-500" />
                    <span>{t("incomplete")}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="size-3.5 text-destructive" />
                    <span>{t("notConnected")}</span>
                  </>
                )}
              </span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isLoading || isRefetching}
          aria-label={t("refreshAria")}
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-none text-[#686c72] transition-colors hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21] dark:hover:text-[#f0f2f5]"
        >
          <RefreshCw
            className={`size-3.5 ${isLoading || isRefetching ? "animate-spin" : ""}`}
          />
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3.5 py-4 font-mono text-xs text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
          <Loader2 className="size-4 animate-spin text-[#0069d3] dark:text-[#388efa]" />
          <span>{t("checkingStatus")}</span>
        </div>
      ) : (
        <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3.5 dark:border-white/10 dark:bg-[#1a1d21]">
          <div className="flex items-start gap-3">
            <div
              className={`flex size-9 shrink-0 items-center justify-center rounded-none border ${isVerified
                ? "border-[#0069d3]/30 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#34d399]/30 dark:bg-[#34d399]/10 dark:text-[#34d399]"
                : "border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5]"
                }`}
            >
              {isVerified ? (
                <CheckCircle2 className="size-4" />
              ) : (
                <Landmark className="size-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {isVerified
                  ? t("activeTitle")
                  : isPartiallyConnected
                    ? t("finishVerificationTitle")
                    : t("connectBankTitle")}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {isVerified && connectStatus?.stripeAccountId
                  ? t("activeDesc")
                  : isPartiallyConnected
                    ? t("incompleteDesc")
                    : t("notConnectedDesc")}
              </p>
            </div>
          </div>

          {canCreateOnboardingLink && (
            <Button
              type="button"
              size="sm"
              variant={isVerified ? "outline" : "default"}
              onClick={() => void handleStartOnboarding()}
              disabled={onboardingLoading}
              className={`h-9 w-full cursor-pointer rounded-none font-mono text-[11px] font-medium uppercase tracking-[0.06em] ${isVerified
                ? "border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                : "border border-[#090a0c] bg-[#090a0c] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                }`}
            >
              {onboardingLoading ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  {t("redirecting")}
                </>
              ) : isVerified ? (
                <>
                  <ExternalLink className="mr-1.5 size-3.5" />
                  {t("updateDetails")}
                </>
              ) : isPartiallyConnected ? (
                <>
                  <ExternalLink className="mr-1.5 size-3.5" />
                  {t("continueOnboarding")}
                </>
              ) : (
                <>
                  <Landmark className="mr-1.5 size-3.5" />
                  {t("connectAccount")}
                </>
              )}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

