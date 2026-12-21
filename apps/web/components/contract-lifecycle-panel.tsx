"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CircleAlert,
  ClipboardCheck,
  FileSignature,
  Loader2,
} from "lucide-react";

import { contractApi } from "@/apiRequests/contract";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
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
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";

type ContractAction = "sign" | "complete";

const CONTRACT_STATUSES = [
  "ACTIVE",
  "PENDING_SIGN",
  "AWAITING_PAYMENT",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
  "REJECTED",
  "EXPIRED",
] as const;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiFail ? error.response.error.message : fallback;
}

export function ContractLifecyclePanel({
  proposalId,
  role,
}: {
  proposalId: number;
  role: "CLIENT" | "FREELANCER";
}) {
  const queryClient = useQueryClient();
  const t = useTranslations("contractLifecycle");
  const tStatus = useTranslations("contractStatus");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { can } = useActionPermission();
  const canViewContracts = can("GET", "/api/contracts");
  const canSignContract = can("PATCH", "/api/contracts/:id/sign");
  const canCompleteContract = can("PATCH", "/api/contracts/:id/complete");
  const [confirmAction, setConfirmAction] = useState<ContractAction | null>(
    null,
  );
  const [pendingAction, setPendingAction] = useState<ContractAction | null>(
    null,
  );
  const contractsQuery = useQuery({
    queryKey: ["contracts", role, proposalId],
    enabled: canViewContracts,
    queryFn: async () => (await contractApi.forProposal(proposalId)).data.data,
  });
  const contract = contractsQuery.data?.find(
    (item) => item.proposalId === proposalId,
  );

  const runAction = async (action: ContractAction) => {
    if (!contract) return;
    if (action === "sign" && !canSignContract) return;
    if (action === "complete" && !canCompleteContract) return;
    setPendingAction(action);
    try {
      if (action === "sign") {
        await contractApi.sign(contract.id);
        toastSuccess({ message: t("signed") });
      } else {
        await contractApi.complete(contract.id);
        toastSuccess({ message: t("completed") });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["contracts"] }),
        queryClient.invalidateQueries({ queryKey: ["contracts-list"] }),
      ]);
      setConfirmAction(null);
    } catch (error) {
      toastError({ message: errorMessage(error, t("updateFailed")) });
    } finally {
      setPendingAction(null);
    }
  };

  if (!canViewContracts) {
    return null;
  }

  if (contractsQuery.isLoading) {
    return (
      <section
        aria-label={t("loadingAria")}
        className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]"
      >
        <Skeleton className="h-5 w-40 rounded-none" />
        <Skeleton className="mt-4 h-16 w-full rounded-none" />
        <Skeleton className="mt-4 h-9 w-32 rounded-none" />
      </section>
    );
  }

  if (contractsQuery.isError) {
    return (
      <section className="rounded-none border border-destructive/40 bg-[#ffffff] p-5 dark:bg-[#121416]">
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-5 text-destructive" />
          <div>
            <h2 className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">{t("unavailableTitle")}</h2>
            <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {t("unavailableHint")}
            </p>
            <Button
              variant="outline"
              className="mt-4 cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
              onClick={() => void contractsQuery.refetch()}
            >
              {t("tryAgain")}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (!contract) {
    return (
      <section className="rounded-none border border-amber-500/35 bg-amber-500/5 p-5">
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-5 text-amber-500" />
          <div>
            <h2 className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">{t("notCreatedTitle")}</h2>
            <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {t("notCreatedHint")}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const hasSigned =
    role === "CLIENT" ? contract.signedByClient : contract.signedByFreelancer;
  const canSign =
    contract.status === "PENDING_SIGN" &&
    !hasSigned &&
    (role === "CLIENT" || contract.signedByClient) &&
    canSignContract;
  const waitingForClientSignature =
    contract.status === "PENDING_SIGN" &&
    role === "FREELANCER" &&
    !contract.signedByClient;
  const hasUnsettledMilestones =
    Array.isArray(contract.milestones) &&
    contract.milestones.some(
      (m) => m.paymentStatus !== "RELEASED" && m.paymentStatus !== "REFUNDED"
    );
  const canComplete =
    role === "CLIENT" &&
    contract.status === "ACTIVE" &&
    canCompleteContract &&
    !hasUnsettledMilestones;
  const isCompleted = contract.status === "COMPLETED";
  const statusText = (CONTRACT_STATUSES as readonly string[]).includes(
    contract.status,
  )
    ? tStatus(contract.status)
    : contract.status;

  return (
    <>
      <section className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 dark:border-white/12 dark:bg-[#121416] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 p-2 text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/10 dark:text-[#388efa]">
              <FileSignature className="size-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("heading", { id: contract.id })}
              </h2>
              <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                {isCompleted ? t("completedHint") : t("signHint")}
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[10px] uppercase tracking-[0.06em] text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
          >
            {statusText}
          </Badge>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/60 p-3 dark:border-white/10 dark:bg-[#1a1d21]/60">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("contractValue")}
            </p>
            <p className="mt-1 font-mono font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {format.number(Number(contract.totalAmount), {
                style: "currency",
                currency: "USD",
              })}
            </p>
          </div>
          <SignatureState
            label={t("clientSignature")}
            signed={contract.signedByClient}
          />
          <SignatureState
            label={t("freelancerSignature")}
            signed={contract.signedByFreelancer}
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {canSign ? (
            <Button
              className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white active:translate-y-px dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={() => setConfirmAction("sign")}
            >
              <FileSignature className="size-4" />
              {t("signAction")}
            </Button>
          ) : null}
          {contract.status === "PENDING_SIGN" && hasSigned ? (
            <p className="self-center text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {t("signatureComplete")}
            </p>
          ) : null}
          {waitingForClientSignature ? (
            <p className="self-center text-sm text-[#686c72] dark:text-[#9a9fa5]">
              Waiting for the Client to sign first before you can countersign.
            </p>
          ) : null}
          {canComplete ? (
            <Button
              className="cursor-pointer rounded-none bg-emerald-600 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-white hover:bg-emerald-700 active:translate-y-px"
              onClick={() => setConfirmAction("complete")}
            >
              <ClipboardCheck className="size-4" />
              {t("completeAction")}
            </Button>
          ) : null}
          {contract.status === "ACTIVE" && role === "FREELANCER" ? (
            <p className="self-center text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {t("activeHint")}
            </p>
          ) : null}
          {isCompleted ? (
            <Button
              asChild
              className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              <Link
                href={
                  role === "CLIENT"
                    ? `/client/profile?tab=reviews&contractId=${contract.id}`
                    : `/freelancer/profile?tab=reviews&contractId=${contract.id}`
                }
              >
                {t("writeReview")}
              </Link>
            </Button>
          ) : null}
        </div>
      </section>

      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <AlertDialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "sign"
                ? t("signConfirmTitle")
                : t("completeConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#686c72] dark:text-[#9a9fa5]">
              {confirmAction === "sign"
                ? t("signConfirmHint")
                : t("completeConfirmHint")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={pendingAction !== null}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pendingAction !== null}
              className="rounded-none bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:bg-[#0069d3] hover:text-white dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={(event) => {
                event.preventDefault();
                if (confirmAction) void runAction(confirmAction);
              }}
            >
              {pendingAction ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              {confirmAction === "sign"
                ? t("confirmSign")
                : t("confirmComplete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function SignatureState({ label, signed }: { label: string; signed: boolean }) {
  const t = useTranslations("contractLifecycle");

  return (
    <div className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7]/60 p-3 dark:border-white/10 dark:bg-[#1a1d21]/60">
      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#090a0c] dark:text-[#f0f2f5]">
        {signed ? <Check className="size-4 text-emerald-600 dark:text-emerald-400" /> : null}
        {signed ? t("signatureSigned") : t("signatureWaiting")}
      </p>
    </div>
  );
}
