"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useBackendMessage } from "@/hooks/use-backend-message";
import { useTranslatedResolver } from "@/lib/form-resolver";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "@/components/icons";
import { Controller, useForm } from "react-hook-form";

import { accountProfileApi } from "@/apiRequests/account-profile";
import { proposalApiRequest } from "@/apiRequests/proposal";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { ContractLifecyclePanel } from "@/components/contract-lifecycle-panel";
import { ApiFail } from "@/lib/http";
import { handleErrorApi } from "@/lib/utils";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/shadcn/field";
import { Input } from "@repo/ui/components/shadcn/input";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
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
import {
  CreateProposalBodySchema,
  ManageProposalMessage,
  SaveProposalDraftBodySchema,
  VerificationStatus,
  type CreateProposalBodyType,
  type ProposalDetailType,
  type SaveProposalDraftBodyType,
} from "@shared/types";
import "@/app/components/home-landing.css";
function isPast(value: string | Date | null) {
  return value !== null && new Date(value).getTime() <= Date.now();
}

export function ProposalDetailContent({
  proposal,
  embedded = false,
  basePath,
}: {
  proposal: ProposalDetailType;
  embedded?: boolean;
  basePath?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("proposalDetail");
  const tJobDetail = useTranslations("jobDetail");
  const tStatus = useTranslations("proposalStatus");
  const tList = useTranslations("proposals");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const translateMessage = useBackendMessage();
  const effectiveBasePath =
    basePath ?? (embedded ? "/freelancer/proposals" : "/proposals");
  const jobBaseUrl = embedded ? "/freelancer/jobs" : "/job";

  const [action, setAction] = useState<"save" | "submit" | "withdraw" | null>(
    null,
  );
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [isKYCDialogOpen, setIsKYCDialogOpen] = useState(false);

  const ensureIdentityVerified = async () => {
    try {
      const status = await accountProfileApi.getIdentityStatus();
      if (status.data?.status !== VerificationStatus.APPROVED) {
        setIsKYCDialogOpen(true);
        return false;
      }
      return true;
    } catch {
      return true;
    }
  };

  const { can } = useActionPermission();
  const canUpdateDraft = can("PATCH", "/api/proposals/:id/draft");
  const canSubmitDraft = can("PATCH", "/api/proposals/:id/submit");
  const canWithdraw = can("PATCH", "/api/proposals/:id/withdraw");
  const canUpdate = can("PATCH", "/api/proposals/:id");

  const isDraft = proposal.status === "DRAFT";
  // Freelancer chỉ rút được đề xuất đang chờ khách hàng xử lý.
  const isActionable = proposal.status === "SUBMITTED";
  const canEditDraft =
    isDraft &&
    proposal.job.status === "OPEN" &&
    !isPast(proposal.job.expiryDate) &&
    !isPast(proposal.job.deadline) &&
    (canUpdateDraft || canUpdate);

  const maxDaysFromDeadline = proposal.job.deadline
    ? Math.max(
      1,
      Math.ceil(
        (new Date(proposal.job.deadline).getTime() - Date.now()) /
        (24 * 60 * 60 * 1000),
      ),
    )
    : undefined;
  const form = useForm<CreateProposalBodyType>({
    mode: "onChange",
    resolver: useTranslatedResolver<CreateProposalBodyType>(
      CreateProposalBodySchema,
    ),
    defaultValues: {
      coverLetter: proposal.coverLetter ?? "",
      bidAmount: proposal.bidAmount ?? undefined,
      deliveryDays: proposal.deliveryDays ?? undefined,
    },
  });

  const watchedBid = form.watch("bidAmount");
  const budgetMin =
    proposal.job.budgetMin !== null ? Number(proposal.job.budgetMin) : null;
  const budgetMax =
    proposal.job.budgetMax !== null ? Number(proposal.job.budgetMax) : null;
  const isBelowBudget =
    budgetMin !== null &&
    watchedBid !== undefined &&
    watchedBid !== null &&
    watchedBid > 0 &&
    watchedBid < budgetMin;
  const isAboveBudget =
    budgetMax !== null &&
    watchedBid !== undefined &&
    watchedBid !== null &&
    watchedBid > budgetMax;

  const draftBody = (): SaveProposalDraftBodyType => {
    const values = form.getValues();
    return {
      ...(values.coverLetter?.trim() && {
        coverLetter: values.coverLetter.trim(),
      }),
      ...(values.bidAmount !== undefined && { bidAmount: values.bidAmount }),
      ...(values.deliveryDays !== undefined && {
        deliveryDays: values.deliveryDays,
      }),
    };
  };

  const validateDraft = () => {
    const body = draftBody();
    if (
      maxDaysFromDeadline &&
      body.deliveryDays !== undefined &&
      body.deliveryDays > maxDaysFromDeadline
    ) {
      form.setError("deliveryDays", {
        type: "manual",
        message: t("deliveryExceedsDeadline", { days: maxDaysFromDeadline }),
      });
      return null;
    }

    const result = SaveProposalDraftBodySchema.safeParse(body);
    if (result.success) return result.data;

    const issue = result.error.issues[0];
    const field = issue?.path[0];
    form.setError(
      field === "bidAmount" ||
        field === "deliveryDays" ||
        field === "coverLetter"
        ? field
        : "coverLetter",
      {
        type: "manual",
        message: translateMessage(
          issue?.message ?? ManageProposalMessage.DRAFT_CONTENT_REQUIRED,
        ),
      },
    );
    return null;
  };

  const handleApiError = (error: unknown, fallback: string) => {
    if (error instanceof ApiFail) {
      handleErrorApi({ error: error.response, setError: form.setError });
      return;
    }
    toastError({ message: fallback });
  };

  const saveDraft = async () => {
    if (!canUpdateDraft && !canUpdate) {
      toastError({ message: t("noPermissionEditDraft") });
      return;
    }
    const body = validateDraft();
    if (!body) return;
    setAction("save");
    try {
      await proposalApiRequest.updateDraft(proposal.id, body);
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toastSuccess({ message: t("draftSaved") });
      router.refresh();
    } catch (error) {
      handleApiError(error, t("saveDraftFailed"));
    } finally {
      setAction(null);
    }
  };
  const submit = form.handleSubmit(async (body) => {
    if (!canSubmitDraft) {
      toastError({ message: t("noPermissionSubmitDraft") });
      return;
    }

    const verified = await ensureIdentityVerified();
    if (!verified) return;

    if (maxDaysFromDeadline && body.deliveryDays > maxDaysFromDeadline) {
      form.setError("deliveryDays", {
        type: "manual",
        message: t("deliveryExceedsDeadline", { days: maxDaysFromDeadline }),
      });
      return;
    }
    setAction("submit");
    try {
      await proposalApiRequest.updateDraft(proposal.id, body);
      await proposalApiRequest.submitDraft(proposal.id);
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toastSuccess({ message: t("submitted") });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiFail && error.status === 403) {
        const status = await accountProfileApi
          .getIdentityStatus()
          .catch(() => null);
        if (status && status.data?.status !== VerificationStatus.APPROVED) {
          setIsKYCDialogOpen(true);
          return;
        }
      }
      handleApiError(error, t("submitFailed"));
    } finally {
      setAction(null);
    }
  });
  const withdraw = async () => {
    if (!canWithdraw) {
      toastError({ message: t("noPermissionWithdraw") });
      return;
    }
    setAction("withdraw");
    try {
      await proposalApiRequest.withdraw(proposal.id);
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toastSuccess({ message: t("withdrawn") });
      setWithdrawOpen(false);
      router.refresh();
    } catch (error) {
      handleApiError(error, t("withdrawFailed"));
    } finally {
      setAction(null);
    }
  };

  return (
    <div
      className={`frevia-landing flex flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)] ${
        embedded ? "min-h-0 flex-1" : "min-h-dvh"
      }`}
    >
      {!embedded && <Header role="FREELANCER" variant="landing" />}
      <main className="flex-1">
        <DashboardPageHeader
          breadcrumb={
            <Link
              href={effectiveBasePath}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-accent)]"
            >
              <ArrowLeft className="size-3.5" />
              {t("backToList")}
            </Link>
          }
          eyebrow={
            <Badge
              variant="secondary"
              className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)]"
            >
              {tStatus(proposal.status)}
            </Badge>
          }
          title={proposal.job.title}
          meta={
            <p className="font-mono text-xs text-[var(--lp-fg-muted)]">
              {t("clientLabel", {
                name:
                  proposal.client.profile?.displayName ??
                  proposal.client.email,
              })}
            </p>
          }
          actions={
            <Link
              href={`${jobBaseUrl}/${proposal.job.slug}`}
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--lp-accent)] hover:underline"
            >
              {t("viewJob")}
            </Link>
          }
        />
        <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-10">
          {proposal.status === "HIRED" ? (
            <div className="lg:col-span-2">
              <ContractLifecyclePanel
                proposalId={proposal.id}
                role="FREELANCER"
              />
            </div>
          ) : null}
          <section className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg)]">
              {t("yourProposal")}
            </h2>
            <form onSubmit={submit} className="mt-5">
              <FieldGroup className="gap-5">
                <Controller
                  name="coverLetter"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)]">
                        {t("coverLetter")}
                      </FieldLabel>
                      <Textarea
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          if (form.formState.errors.coverLetter) {
                            form.clearErrors("coverLetter");
                          }
                        }}
                        disabled={!canEditDraft || action !== null}
                        className="min-h-52 rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface)] shadow-none focus-visible:border-[var(--lp-accent)] focus-visible:ring-0"
                        maxLength={5000}
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid ? (
                        <FieldError errors={[fieldState.error]} />
                      ) : null}
                    </Field>
                  )}
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Controller
                    name="bidAmount"
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <div className="flex flex-col gap-0.5">
                          <FieldLabel className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)]">
                            {t("yourBid")}
                          </FieldLabel>
                          {budgetMin || budgetMax ? (
                            <span className="font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                              {t("budgetHint", {
                                range:
                                  budgetMin && budgetMax
                                    ? `${format.number(budgetMin)} - ${format.number(budgetMax)}`
                                    : budgetMin
                                      ? `>= ${format.number(budgetMin)}`
                                      : `<= ${format.number(budgetMax!)}`,
                              })}
                            </span>
                          ) : null}
                        </div>
                        <Input
                          type="text"
                          inputMode="decimal"
                          className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono tabular-nums shadow-none focus-visible:border-[var(--lp-accent)] focus-visible:ring-0"
                          disabled={!canEditDraft || action !== null}
                          value={field.value ?? ""}
                          onFocus={(e) => e.target.select()}
                          onChange={(event) => {
                            let val = event.target.value.replace(/[^\d.]/g, "");
                            if (/^0\d/.test(val)) {
                              val = val.replace(/^0+/, "");
                              if (val === "") val = "0";
                            }
                            field.onChange(
                              val === "" ? undefined : Number(val),
                            );
                            if (form.formState.errors.bidAmount) {
                              form.clearErrors("bidAmount");
                            }
                          }}
                          aria-invalid={fieldState.invalid}
                        />
                        {isBelowBudget ? (
                          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                            ⚠️ {t("bidBelowMin", { min: format.number(budgetMin!) })}
                          </p>
                        ) : null}
                        {isAboveBudget ? (
                          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                            ⚠️ {t("bidAboveMax", { max: format.number(budgetMax!) })}
                          </p>
                        ) : null}
                        {fieldState.invalid ? (
                          <FieldError errors={[fieldState.error]} />
                        ) : null}
                      </Field>
                    )}
                  />
                  <Controller
                    name="deliveryDays"
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <div className="flex flex-col gap-0.5">
                          <FieldLabel className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)]">
                            {t("deliveryDaysInput")}
                          </FieldLabel>
                          {proposal.job.deadline && maxDaysFromDeadline ? (
                            <span className="font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                              {t("deadlineHint", {
                                deadline: format.dateTime(
                                  new Date(proposal.job.deadline),
                                  { dateStyle: "medium" },
                                ),
                                days: maxDaysFromDeadline,
                              })}
                            </span>
                          ) : null}
                        </div>
                        <Input
                          type="text"
                          inputMode="numeric"
                          className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono tabular-nums shadow-none focus-visible:border-[var(--lp-accent)] focus-visible:ring-0"
                          disabled={!canEditDraft || action !== null}
                          value={field.value ?? ""}
                          onFocus={(e) => e.target.select()}
                          onChange={(event) => {
                            let val = event.target.value.replace(/[^\d]/g, "");
                            if (/^0\d/.test(val)) {
                              val = val.replace(/^0+/, "");
                              if (val === "") val = "0";
                            }
                            field.onChange(
                              val === "" ? undefined : Number(val),
                            );
                            if (form.formState.errors.deliveryDays) {
                              form.clearErrors("deliveryDays");
                            }
                          }}
                          aria-invalid={fieldState.invalid}
                        />
                        {fieldState.invalid ? (
                          <FieldError errors={[fieldState.error]} />
                        ) : null}
                      </Field>
                    )}
                  />
                </div>
              </FieldGroup>
              {canEditDraft ? (
                <div className="mt-6 flex flex-wrap gap-3">
                  {canUpdateDraft || canUpdate ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                      disabled={action !== null}
                      onClick={() => void saveDraft()}
                    >
                      {action === "save" ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                      ) : null}
                      {t("saveDraft")}
                    </Button>
                  ) : null}
                  {canSubmitDraft ? (
                    <Button
                      type="submit"
                      className="btn-primary-themed h-10 cursor-pointer rounded-none font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
                      disabled={action !== null}
                    >
                      {action === "submit" ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                      ) : null}
                      {t("submitProposal")}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {isDraft && !canEditDraft ? (
                <p className="mt-4 text-sm text-[var(--lp-fg-muted)]">
                  {t("draftLocked")}
                </p>
              ) : null}
            </form>
          </section>
          <aside className="h-fit rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-6">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--lp-fg)]">
              {t("summaryTitle")}
            </h2>
            <dl className="mt-4 divide-y divide-[var(--lp-ring)] border-t border-[var(--lp-ring)] text-sm">
              <div className="py-3">
                <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                  {tList("bidLabel")}
                </dt>
                <dd className="mt-1 font-mono font-semibold tabular-nums text-[var(--lp-fg)]">
                  {proposal.bidAmount === null
                    ? tCommon("notSet")
                    : `$${format.number(proposal.bidAmount)}`}
                </dd>
              </div>
              <div className="py-3">
                <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                  {tList("deliveryLabel")}
                </dt>
                <dd className="mt-1 font-mono font-semibold tabular-nums text-[var(--lp-fg)]">
                  {proposal.deliveryDays
                    ? tList("deliveryDays", { count: proposal.deliveryDays })
                    : tCommon("notSet")}
                </dd>
              </div>
              <div className="py-3">
                <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                  {t("submittedLabel")}
                </dt>
                <dd className="mt-1 font-mono font-semibold tabular-nums text-[var(--lp-fg)]">
                  {proposal.submittedAt
                    ? format.dateTime(new Date(proposal.submittedAt), {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                    : tList("notSubmitted")}
                </dd>
              </div>
            </dl>
            {isActionable && canWithdraw ? (
              <Button
                variant="outline"
                className="mt-5 h-10 w-full cursor-pointer rounded-none border-destructive/40 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setWithdrawOpen(true)}
              >
                {t("withdrawAction")}
              </Button>
            ) : null}
          </aside>
        </div>
      </main>
      <AlertDialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#090a0c] dark:text-[#f0f2f5]">{t("withdrawTitle")}</AlertDialogTitle>
            <AlertDialogDescription className="text-[#4b5563] dark:text-[#9a9fa5]">
              {t("withdrawHint")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={action === "withdraw"}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={action === "withdraw"}
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                void withdraw();
              }}
            >
              {action === "withdraw" ? t("withdrawing") : t("withdraw")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={isKYCDialogOpen} onOpenChange={setIsKYCDialogOpen}>
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#090a0c] dark:text-[#f0f2f5]">
              {tJobDetail("kycDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#4b5563] dark:text-[#9a9fa5]">
              {tJobDetail("kycDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12">
              {tJobDetail("kycDialog.cancel")}
            </AlertDialogCancel>
            <Button
              className="rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={() => {
                setIsKYCDialogOpen(false);
                router.push("/freelancer/profile?tab=identity");
              }}
            >
              {tJobDetail("kycDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {!embedded && <Footer variant="landing" />}
    </div>
  );
}
