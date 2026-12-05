"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  SavedCardsSkeleton,
  TransactionsRowsSkeleton,
} from "@/components/profile/profile-skeletons";
import { paymentApiRequest } from "@/apiRequests/payment";
import { Button } from "@repo/ui/components/shadcn/button";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  XCircle,
} from "@/components/icons";
import type {
  GetTransactionListQueryType,
  StripeConnectStatusResponseType,
  TransactionType,
} from "@shared/types";

function money(amount: number | string, currency: string = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(Number(amount));
}

function formatDate(date: string | Date | null | undefined, locale: string) {
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

interface PaymentSettingsProps {
  userRole?: string;
}

export function PaymentSettings({ userRole }: PaymentSettingsProps) {
  const t = useTranslations("payments");
  const locale = useLocale();
  const { can } = useActionPermission();
  const canGetPaymentMethods = can("GET", "/api/payments/payment-methods");
  const canGetConnectStatus = can("GET", "/api/payments/connect/status");
  const canCreateOnboardingLink = can(
    "POST",
    "/api/payments/connect/onboarding-link",
  );
  const canGetTransactions = can("GET", "/api/payments/transactions");

  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedType, setSelectedType] = useState<string>("ALL");

  const isFreelancerOrExpert =
    userRole === "FREELANCER" || userRole === "EXPERT";

  // Query Saved Payment Methods (Cards) for Client
  const {
    data: paymentMethodsData,
    isLoading: paymentMethodsLoading,
  } = useQuery({
    queryKey: ["saved-payment-methods"],
    queryFn: async () => {
      const res = await paymentApiRequest.getSavedPaymentMethods();
      return res.data;
    },
    enabled: !isFreelancerOrExpert && canGetPaymentMethods,
  });

  // Query Connect Status (only relevant for recipients)
  const {
    data: connectStatus,
    isLoading: connectLoading,
    refetch: refetchConnect,
  } = useQuery<StripeConnectStatusResponseType>({
    queryKey: ["stripe-connect-status"],
    queryFn: async () => {
      const res = await paymentApiRequest.getConnectStatus();
      return res.data;
    },
    enabled: isFreelancerOrExpert && canGetConnectStatus,
  });

  // Query Transaction History
  const {
    data: transactionsData,
    isLoading: transactionsLoading,
    refetch: refetchTransactions,
  } = useQuery({
    queryKey: ["transactions", page, selectedType],
    queryFn: async () => {
      const query: Partial<GetTransactionListQueryType> = {
        page,
        limit: 10,
        ...(selectedType !== "ALL" && {
          type: selectedType as TransactionType["type"],
        }),
      };
      const res = await paymentApiRequest.getTransactions(query);
      return res.data;
    },
    enabled: canGetTransactions,
  });

  const handleStartOnboarding = async () => {
    setOnboardingLoading(true);
    try {
      const res = await paymentApiRequest.getOnboardingLink();
      if (res.data?.onboardingUrl) {
        toastSuccess({ message: t("settings.redirectingToast") });
        window.location.href = res.data.onboardingUrl;
      }
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "response" in err
            ? (err as { response?: { error?: { message?: string } } }).response
                ?.error?.message || t("settings.accountCreationFailed")
            : t("settings.onboardingLinkFailed");
      toastError({
        message: errorMsg,
      });
    } finally {
      setOnboardingLoading(false);
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "ESCROW_DEPOSIT":
        return {
          label: t("types.ESCROW_DEPOSIT"),
          className: "bg-blue-50 text-[#0069D3] border-blue-200 dark:bg-blue-950/40 dark:text-blue-400",
        };
      case "MILESTONE_PAYOUT":
        return {
          label: t("types.PAYOUT_SHORT"),
          className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400",
        };
      case "PLATFORM_FEE":
        return {
          label: t("types.PLATFORM_FEE"),
          className: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400",
        };
      case "REFUND":
        return {
          label: t("types.REFUND"),
          className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400",
        };
      default:
        return {
          label: type,
          className: "bg-zinc-100 text-zinc-700 border-zinc-200",
        };
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "SUCCEEDED":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-3" /> {t("statuses.SUCCEEDED")}
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
            <Clock className="size-3" /> {t("statuses.PENDING")}
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
            <XCircle className="size-3" /> {t("statuses.FAILED")}
          </span>
        );
      case "REFUNDED":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-600 dark:text-purple-400">
            <RefreshCw className="size-3" /> {t("statuses.REFUNDED")}
          </span>
        );
      default:
        return <span className="text-[11px] text-muted-foreground">{status}</span>;
    }
  };

  return (
    <div className="space-y-8 font-sans">
      {/* 1. Stripe Connect Card (For Freelancer & Expert) */}
      {isFreelancerOrExpert && canGetConnectStatus && (
        <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex flex-col justify-between gap-4 border-b border-[#090a0c]/12 pb-5 dark:border-white/10 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/25 dark:bg-[#388efa]/15 dark:text-[#388efa]">
                  <Wallet className="size-4" />
                </div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("connect.title")}
                </h3>
              </div>
              <p className="max-w-2xl pt-1 text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {t("settings.connectSubtitle")}
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetchConnect()}
              disabled={connectLoading}
              className="h-9 shrink-0 cursor-pointer self-start rounded-none border-[#090a0c]/15 bg-transparent px-3.5 font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa] sm:self-center"
            >
              <RefreshCw
                className={`mr-1.5 size-3.5 ${connectLoading ? "animate-spin" : ""}`}
              />
              {t("settings.refreshStatus")}
            </Button>
          </div>

          <div className="pt-5">
            {connectLoading ? (
              <div className="flex items-center gap-2 py-4 font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
                <Loader2 className="size-4 animate-spin text-[#0069d3] dark:text-[#388efa]" />
                <span>{t("settings.checkingVerification")}</span>
              </div>
            ) : connectStatus?.isConnected && connectStatus.payoutsEnabled ? (
              <div className="flex flex-col items-start justify-between gap-4 rounded-none border border-emerald-500/30 bg-emerald-500/5 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-none border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                        {t("settings.connectedActive")}
                      </span>
                      <Badge className="rounded-none border border-emerald-500/30 bg-emerald-600/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-emerald-700 dark:text-emerald-400">
                        {t("connect.verified")}
                      </Badge>
                    </div>
                    <span className="mt-0.5 block font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                      {t("settings.accountId", {
                        id: connectStatus.stripeAccountId ?? "",
                      })}
                    </span>
                  </div>
                </div>

                {canCreateOnboardingLink && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleStartOnboarding}
                    disabled={onboardingLoading}
                    className="h-9 shrink-0 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                  >
                    {onboardingLoading ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <ExternalLink className="mr-1.5 size-3.5" />
                    )}
                    {t("settings.expressDashboard")}
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 rounded-none border border-amber-500/30 bg-amber-500/5 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                      {t("settings.noPayoutAccount")}
                    </span>
                    <Badge className="rounded-none border border-amber-500/30 bg-amber-500/10 font-mono text-[10px] uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400">
                      {t("settings.actionRequired")}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                    {t("settings.noPayoutDesc")}
                  </p>
                </div>

                {canCreateOnboardingLink && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleStartOnboarding}
                    disabled={onboardingLoading}
                    className="h-9 shrink-0 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                  >
                    {onboardingLoading ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <Building2 className="mr-1.5 size-3.5" />
                    )}
                    {t("settings.connectBankBtn")}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Client Saved Payment Methods Card */}
      {!isFreelancerOrExpert && canGetPaymentMethods && (
        <div className="space-y-5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex flex-col justify-between gap-4 border-b border-[#090a0c]/12 pb-4 dark:border-white/10 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/25 dark:bg-[#388efa]/15 dark:text-[#388efa]">
                <CreditCard className="size-4" />
              </div>
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("settings.savedMethodsTitle")}
                </h3>
                <p className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {t("settings.savedMethodsSubtitle")}
                </p>
              </div>
            </div>
          </div>

          {paymentMethodsLoading ? (
            <SavedCardsSkeleton label={t("settings.loadingSavedCards")} />
          ) : paymentMethodsData?.paymentMethods &&
            paymentMethodsData.paymentMethods.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {paymentMethodsData.paymentMethods.map((pm) => (
                <div
                  key={pm.id}
                  className="relative space-y-2 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#090a0c] dark:text-[#f0f2f5]">
                      {pm.brand}
                    </span>
                    {pm.isDefault && (
                      <Badge className="rounded-none border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-emerald-700 dark:text-emerald-400">
                        {t("settings.defaultBadge")}
                      </Badge>
                    )}
                  </div>
                  <div className="font-mono text-sm font-semibold tracking-widest tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                    •••• •••• •••• {pm.last4}
                  </div>
                  <div className="flex items-center justify-between border-t border-[#090a0c]/10 pt-1.5 font-mono text-[11px] tabular-nums text-[#686c72] dark:border-white/10 dark:text-[#9a9fa5]">
                    <span>{t("settings.expires")}</span>
                    <span>
                      {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] p-5 text-center dark:border-white/12 dark:bg-[#1a1d21]">
              <CreditCard className="mx-auto size-6 stroke-1 text-[#686c72] dark:text-[#9a9fa5]" />
              <p className="mx-auto max-w-sm text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("settings.noCardsSavedDesc")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. Client Escrow Info Card */}
      {!isFreelancerOrExpert && (
        <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
          <div className="flex items-center gap-3 border-b border-[#090a0c]/12 pb-4 dark:border-white/10">
            <div className="flex size-8 items-center justify-center rounded-none border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("settings.escrowInfoTitle")}
              </h3>
              <p className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("settings.escrowInfoSubtitle")}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 pt-4 text-xs text-[#686c72] dark:text-[#9a9fa5] md:grid-cols-3">
            <div className="space-y-1 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
              <span className="block font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("settings.escrowStep1Title")}
              </span>
              <p>{t("settings.escrowStep1Desc")}</p>
            </div>
            <div className="space-y-1 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
              <span className="block font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("settings.escrowStep2Title")}
              </span>
              <p>{t("settings.escrowStep2Desc")}</p>
            </div>
            <div className="space-y-1 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
              <span className="block font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("settings.escrowStep3Title")}
              </span>
              <p>{t("settings.escrowStep3Desc")}</p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Transaction History Table */}
      {canGetTransactions && (
        <div className="space-y-5 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
              <History className="size-4" />
            </div>
            <div>
              <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("settings.historyTitle")}
              </h3>
              <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("settings.historySubtitle")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3 font-mono text-xs font-medium text-[#090a0c] focus-visible:border-[#0069d3] focus-visible:outline-none dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
            >
              <option value="ALL">{t("settings.allTransactionTypes")}</option>
              <option value="ESCROW_DEPOSIT">
                {t("types.ESCROW_DEPOSIT")}
              </option>
              <option value="MILESTONE_PAYOUT">
                {t("types.PAYOUT_SHORT")}
              </option>
              <option value="PLATFORM_FEE">{t("types.PLATFORM_FEE")}</option>
              <option value="REFUND">{t("types.REFUND")}</option>
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetchTransactions()}
              disabled={transactionsLoading}
              className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent px-3 text-xs hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
            >
              <RefreshCw
                className={`size-3.5 ${transactionsLoading ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="overflow-x-auto rounded-none border border-[#090a0c]/12 dark:border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[11px] uppercase tracking-[0.06em] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
              <tr>
                <th className="px-4 py-3 font-semibold">{t("detail.date")}</th>
                <th className="px-4 py-3 font-semibold">{t("detail.type")}</th>
                <th className="px-4 py-3 text-right font-semibold">
                  {t("billing.colAmount")}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t("billing.colStatus")}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t("detail.referenceId")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#090a0c]/10 dark:divide-white/10">
              {transactionsLoading ? (
                <TransactionsRowsSkeleton />
              ) : transactionsData?.data && transactionsData.data.length > 0 ? (
                transactionsData.data.map((tx: TransactionType) => {
                  const typeBadge = getTypeBadge(tx.type);
                  const isDebit =
                    tx.type === "MILESTONE_PAYOUT" ||
                    tx.type === "ARBITRATOR_PAYOUT";

                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-[#f4f5f7]/60 dark:hover:bg-[#1a1d21]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                        {formatDate(tx.createdAt, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-block rounded-none border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] ${typeBadge.className}`}
                        >
                          {typeBadge.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums">
                        <span
                          className={
                            isDebit
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-[#090a0c] dark:text-[#f0f2f5]"
                          }
                        >
                          {isDebit ? "+" : ""}
                          {money(tx.amount, tx.currency)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {getStatusBadge(tx.status)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                        {tx.stripePaymentIntentId ||
                          tx.stripeTransferId ||
                          tx.stripeRefundId ||
                          `#${tx.id}`}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-[#686c72] dark:text-[#9a9fa5]"
                  >
                    <CreditCard className="mx-auto mb-2 size-6 text-[#686c72]/40 dark:text-[#9a9fa5]/40" />
                    <span>{t("settings.noTransactionsRecorded")}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {transactionsData && transactionsData.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
            <span className="tabular-nums">
              {t("settings.pageSummary", {
                page: transactionsData.page,
                totalPages: transactionsData.totalPages,
                totalItems: transactionsData.totalItems,
              })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
              >
                {t("billing.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(transactionsData.totalPages, p + 1))
                }
                disabled={page >= transactionsData.totalPages}
                className="h-8 rounded-none border-[#090a0c]/15 px-3 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
              >
                {t("billing.next")}
              </Button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
