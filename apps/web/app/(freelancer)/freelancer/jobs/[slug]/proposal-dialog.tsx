"use client";

import { useTranslatedResolver } from "@/lib/form-resolver";
import { useBackendMessage } from "@/hooks/use-backend-message";
import { Loader2 } from "@/components/icons";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { useState } from "react";

import { proposalApiRequest } from "@/apiRequests/proposal";
import { ApiFail } from "@/lib/http";
import { handleErrorApi } from "@/lib/utils";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/shadcn/field";
import { Input } from "@repo/ui/components/shadcn/input";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  CreateProposalBodySchema,
  SaveProposalDraftBodySchema,
  type CreateProposalBodyType,
  type SaveProposalDraftBodyType,
} from "@shared/types";

type ProposalDialogProps = {
  jobId: number;
  jobTitle: string;
  budgetMin?: number | null;
  budgetMax?: number | null;
  deadline?: Date | string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ProposalDialog({
  jobId,
  jobTitle,
  budgetMin,
  budgetMax,
  deadline,
  open,
  onOpenChange,
}: ProposalDialogProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("jobProposal");
  const format = useFormatter();
  const translateMessage = useBackendMessage();
  const [action, setAction] = useState<"draft" | "submit" | null>(null);

  const { can } = useActionPermission();
  const canCreate = can("POST", "/api/proposals/jobs/:jobId");
  const canSaveDraft = can("POST", "/api/proposals/jobs/:jobId/drafts");

  const maxDaysFromDeadline = deadline
    ? Math.max(
      1,
      Math.ceil(
        (new Date(deadline).getTime() - Date.now()) / (24 * 60 * 60 * 1000),
      ),
    )
    : undefined;

  const form = useForm<CreateProposalBodyType>({
    mode: "onChange",
    resolver: useTranslatedResolver<CreateProposalBodyType>(
      CreateProposalBodySchema,
    ),
    defaultValues: {
      coverLetter: "",
      bidAmount: undefined,
      deliveryDays: undefined,
    },
  });

  const watchedBid = form.watch("bidAmount");
  const isBelowBudget =
    budgetMin !== undefined &&
    budgetMin !== null &&
    watchedBid !== undefined &&
    watchedBid !== null &&
    watchedBid > 0 &&
    watchedBid < budgetMin;
  const isAboveBudget =
    budgetMax !== undefined &&
    budgetMax !== null &&
    watchedBid !== undefined &&
    watchedBid !== null &&
    watchedBid > budgetMax;

  const finish = (proposalId: number, message: string, redirect = true) => {
    toastSuccess({ message });
    onOpenChange(false);
    void queryClient.invalidateQueries({ queryKey: ["proposals"] });
    if (redirect) router.push(`/freelancer/proposals/${proposalId}`);
    router.refresh();
  };
  const handleApiError = (error: unknown, fallback: string) => {
    if (error instanceof ApiFail && error.status === 409) {
      onOpenChange(false);
      toastError({
        message: t("alreadyExists"),
      });
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      void proposalApiRequest.getMyProposalForJob(jobId).then((proposal) => {
        if (proposal) router.push(`/freelancer/proposals/${proposal.id}`);
        else router.refresh();
      });
      return;
    }

    if (error instanceof ApiFail)
      handleErrorApi({ error: error.response, setError: form.setError });
    else toastError({ message: fallback });
  };

  const saveDraft = async () => {
    if (!canSaveDraft) {
      toastError({ message: t("saveFailed") });
      return;
    }
    const values = form.getValues();
    const body: SaveProposalDraftBodyType = {
      ...(values.coverLetter?.trim() && {
        coverLetter: values.coverLetter.trim(),
      }),
      ...(values.bidAmount !== undefined && { bidAmount: values.bidAmount }),
      ...(values.deliveryDays !== undefined && {
        deliveryDays: values.deliveryDays,
      }),
    };
    if (!Object.keys(body).length) {
      form.setError("coverLetter", {
        type: "manual",
        message: translateMessage("Error.ProposalDraftContentRequired"),
      });
      return;
    }

    if (
      maxDaysFromDeadline &&
      body.deliveryDays !== undefined &&
      body.deliveryDays > maxDaysFromDeadline
    ) {
      form.setError("deliveryDays", {
        type: "manual",
        message: t("deliveryExceedsDeadline", { days: maxDaysFromDeadline }),
      });
      return;
    }

    const validation = SaveProposalDraftBodySchema.safeParse(body);
    if (!validation.success) {
      validation.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (
          field === "coverLetter" ||
          field === "bidAmount" ||
          field === "deliveryDays"
        ) {
          form.setError(field, {
            type: "manual",
            message: translateMessage(issue.message),
          });
        }
      });
      return;
    }

    setAction("draft");
    try {
      const response = await proposalApiRequest.saveDraft(
        jobId,
        validation.data,
      );
      finish(response.data.id, t("draftSaved"), false);
    } catch (error) {
      handleApiError(error, t("saveFailed"));
    } finally {
      setAction(null);
    }
  };

  const submit = form.handleSubmit(async (body) => {
    if (!canCreate) {
      toastError({ message: t("submitFailed") });
      return;
    }

    if (maxDaysFromDeadline && body.deliveryDays > maxDaysFromDeadline) {
      form.setError("deliveryDays", {
        type: "manual",
        message: t("deliveryExceedsDeadline", { days: maxDaysFromDeadline }),
      });
      return;
    }
    setAction("submit");
    try {
      const response = await proposalApiRequest.create(jobId, body);
      finish(response.data.id, t("submitted"));
    } catch (error) {
      handleApiError(error, t("submitFailed"));
    } finally {
      setAction(null);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
            {t("title")}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("description", { jobTitle })}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="py-2">
          <FieldGroup className="gap-5">
            <Controller
              name="coverLetter"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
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
                    className="min-h-40 resize-y rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                    placeholder={t("coverLetterPlaceholder")}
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
                      <FieldLabel className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                        {t("bid")}
                      </FieldLabel>
                      {budgetMin || budgetMax ? (
                        <span className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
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
                      className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] font-mono tabular-nums shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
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
                      placeholder="15000000"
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
                      <FieldLabel className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                        {t("deliveryDays")}
                      </FieldLabel>
                      {deadline && maxDaysFromDeadline ? (
                        <span className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                          {t("deadlineHint", {
                            deadline: format.dateTime(new Date(deadline), {
                              dateStyle: "medium",
                            }),
                            days: maxDaysFromDeadline,
                          })}
                        </span>
                      ) : null}
                    </div>
                    <Input
                      type="text"
                      inputMode="numeric"
                      className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] font-mono tabular-nums shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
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
                      placeholder="20"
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
          <DialogFooter className="mt-6 gap-2 sm:gap-3">
            {canSaveDraft ? (
              <Button
                type="button"
                variant="outline"
                className="h-10 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                disabled={action !== null}
                onClick={() => void saveDraft()}
              >
                {action === "draft" ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : null}
                {t("saveDraft")}
              </Button>
            ) : null}
            {canCreate ? (
              <Button
                type="submit"
                className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                disabled={action !== null}
              >
                {action === "submit" ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : null}
                {t("submit")}
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
