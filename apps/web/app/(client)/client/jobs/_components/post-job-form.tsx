"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { useTranslatedResolver } from "@/lib/form-resolver";
import { CheckCircle2, Minus, Plus } from "lucide-react";
import { AlertTriangle, ChevronRight, X } from "@/components/icons";
import {
  CreateJobBodySchema,
  MAX_JOB_POSITIONS_REQUIRED,
  MIN_JOB_POSITIONS_REQUIRED,
  MIN_MULTIPLE_JOB_POSITIONS_REQUIRED,
  type CreateJobBodyType,
  type JobType,
} from "@shared/types";

import jobApiRequest from "@/apiRequests/job";
import jobCategoryApiRequest from "@/apiRequests/job-category";
import { proposalApiRequest } from "@/apiRequests/proposal";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import { toDateInputValue, toEndOfDayIso } from "@/lib/format";
import { handleErrorApi } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/shadcn/field";
import { Input } from "@repo/ui/components/shadcn/input";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { Badge } from "@repo/ui/components/shadcn/badge";
import {
  toastError,
  toastSuccess,
  toastWarning,
} from "@repo/ui/components/shadcn/toast";

type PostJobFormProps = {
  mode?: "dialog" | "page";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved: (job: JobType) => void;
  onCancel?: () => void;
  job?: JobType;
  existingJobs?: Array<{ id: number; title: string }>;
};

type JobFormValues = {
  title: string;
  description: string;
  budgetMin: number | null;
  budgetMax: number | null;
  budgetType: "FIXED_PRICE";
  deadline: Date | null;
  expiryDate: Date | null;
  skills: number[];
  jobCategories: number[];
  hiringType: "SINGLE" | "MULTIPLE";
  positionsRequired: number | null;
};

const emptyJobForm: JobFormValues = {
  title: "",
  description: "",
  budgetMin: null,
  budgetMax: null,
  budgetType: "FIXED_PRICE",
  deadline: null,
  expiryDate: null,
  skills: [],
  jobCategories: [],
  hiringType: "SINGLE",
  positionsRequired: MIN_JOB_POSITIONS_REQUIRED,
};

function getJobFormValues(job?: JobType): JobFormValues {
  if (!job) return emptyJobForm;

  return {
    title: job.title,
    description: job.description ?? "",
    budgetMin: job.budgetMin,
    budgetMax: job.budgetMax,
    budgetType: job.budgetType,
    deadline: job.deadline
      ? new Date(toEndOfDayIso(toDateInputValue(job.deadline)))
      : null,
    expiryDate: job.expiryDate
      ? new Date(toEndOfDayIso(toDateInputValue(job.expiryDate)))
      : null,
    skills: job.skills?.map((skill) => skill.skillId) ?? [],
    jobCategories: job.jobCategories?.map((jobCategory) => jobCategory.id) ?? [],
    hiringType: job.hiringType,
    positionsRequired: job.positionsRequired,
  };
}

function getFirstErrorMessage(errorTree: unknown): string | null {
  if (!errorTree || typeof errorTree !== "object") return null;

  if (
    "message" in errorTree &&
    typeof errorTree.message === "string" &&
    errorTree.message.trim()
  ) {
    return errorTree.message;
  }

  for (const value of Object.values(errorTree)) {
    const found = getFirstErrorMessage(value);
    if (found) return found;
  }

  return null;
}

export function PostJobForm({
  mode = "dialog",
  open = true,
  onOpenChange,
  onSaved,
  onCancel,
  job,
  existingJobs: existingJobsProp,
}: PostJobFormProps) {
  const t = useTranslations("postJobForm");
  const tCommon = useTranslations("common");
  const isDialog = mode === "dialog";
  const isActive = isDialog ? open : true;
  const [skillInput, setSkillInput] = useState("");
  const [skillOptions, setSkillOptions] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [selectedSkills, setSelectedSkills] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [isSkillMenuOpen, setIsSkillMenuOpen] = useState(false);
  const skillPickerRef = useRef<HTMLDivElement>(null);
  const [categoryInput, setCategoryInput] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [selectedCategories, setSelectedCategories] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const categoryPickerRef = useRef<HTMLDivElement>(null);
  const { can } = useActionPermission();
  const canSearchSkills = can("GET", "/api/manage-jobs/skills");
  const canCreate = can("POST", "/api/manage-jobs");
  const canUpdate = can("PATCH", "/api/manage-jobs/:id");

  const form = useForm<JobFormValues, unknown, CreateJobBodyType>({
    resolver: useTranslatedResolver<JobFormValues, CreateJobBodyType>(
      CreateJobBodySchema,
    ),
    defaultValues: emptyJobForm,
  });

  const [loadedExistingJobs, setLoadedExistingJobs] = useState<
    Array<{ id: number; title: string }>
  >([]);
  const [isDuplicateTitle, setIsDuplicateTitle] = useState(false);
  const [proposalsCount, setProposalsCount] = useState<number>(
    job?.proposalsCount ?? 0,
  );
  const [pendingUpdateData, setPendingUpdateData] =
    useState<CreateJobBodyType | null>(null);
  const [isConfirmUpdateOpen, setIsConfirmUpdateOpen] = useState(false);

  const isJobEditable =
    !job ||
    job.status === "DRAFT" ||
    job.status === "OPEN" ||
    job.status === "CLOSED";

  useEffect(() => {
    if (!job?.id || !isActive) return;
    let cancelled = false;
    proposalApiRequest
      .getClientJobProposals(job.id, { limit: 1 })
      .then((res) => {
        if (
          !cancelled &&
          res.success &&
          res.data?.totalItems !== undefined
        ) {
          setProposalsCount(res.data.totalItems);
        }
      })
      .catch(() => {
        // Fallback to job.proposalsCount
      });
    return () => {
      cancelled = true;
    };
  }, [job?.id, isActive]);

  useEffect(() => {
    if (!isActive) return;
    if (existingJobsProp && existingJobsProp.length > 0) return;
    let cancelled = false;

    jobApiRequest
      .getClientJobs({ limit: 20 })
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          const list = Array.isArray(res.data?.data) ? res.data.data : [];
          setLoadedExistingJobs(
            list.map((j) => ({
              id: j.id,
              title: j.title.trim().toLowerCase(),
            })),
          );
        }
      })
      .catch(() => {
        // Silently ignore if fails to load client jobs
      });

    return () => {
      cancelled = true;
    };
  }, [isActive, existingJobsProp]);

  const allExistingJobs = useMemo(() => {
    if (existingJobsProp && existingJobsProp.length > 0) {
      return existingJobsProp.map((j) => ({
        id: j.id,
        title: j.title.trim().toLowerCase(),
      }));
    }
    return loadedExistingJobs;
  }, [existingJobsProp, loadedExistingJobs]);

  const currentTitle = form.watch("title");
  const hasClientMatch = useMemo(() => {
    const trimmed = (currentTitle ?? "").trim().toLowerCase();
    if (!trimmed) return false;
    return allExistingJobs.some(
      (existing) => existing.id !== job?.id && existing.title === trimmed,
    );
  }, [currentTitle, allExistingJobs, job?.id]);

  const hasDuplicateTitle = isDuplicateTitle || hasClientMatch;

  useEffect(() => {
    if (!isActive) return;
    form.reset(getJobFormValues(job));
    setProposalsCount(job?.proposalsCount ?? 0);
    setIsConfirmUpdateOpen(false);
    setPendingUpdateData(null);
    setSelectedSkills(
      job?.skills?.map((skill) => ({
        id: skill.skillId,
        name: skill.skill.name,
      })) ?? [],
    );
    setSelectedCategories(
      job?.jobCategories?.map((jobCategory) => ({
        id: jobCategory.id,
        name: jobCategory.name,
      })) ?? [],
    );
    setSkillInput("");
    setSkillOptions([]);
    setIsSkillMenuOpen(false);
    setCategoryInput("");
    setCategoryOptions([]);
    setIsCategoryMenuOpen(false);
  }, [form, job, isActive]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!skillPickerRef.current?.contains(event.target as Node)) {
        setIsSkillMenuOpen(false);
      }
      if (!categoryPickerRef.current?.contains(event.target as Node)) {
        setIsCategoryMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  useEffect(() => {
    if (!isActive || !isSkillMenuOpen || !canSearchSkills) return;

    const search = skillInput.trim();
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await jobApiRequest.searchSkills(search);
        if (response.success) setSkillOptions(response.data);
      } catch {
        setSkillOptions([]);
      }
    }, search ? 250 : 0);

    return () => window.clearTimeout(timeoutId);
  }, [isActive, skillInput, isSkillMenuOpen, canSearchSkills]);

  // UC-46.06: tìm danh mục công việc đang hoạt động (giống bộ chọn kỹ năng —
  // gõ để tìm, cuộn danh sách để chọn nhiều danh mục).
  useEffect(() => {
    if (!isActive || !isCategoryMenuOpen) return;

    const search = categoryInput.trim();
    let cancelled = false;
    const timeoutId = window.setTimeout(async () => {
      setCategoriesLoading(true);
      try {
        const response = await jobCategoryApiRequest.getJobCategories({
          search: search || undefined,
          limit: 50,
        });
        if (cancelled) return;
        setCategoryOptions(
          response.data.jobCategories.map((jobCategory) => ({
            id: jobCategory.id,
            name: jobCategory.name,
          })),
        );
      } catch {
        if (!cancelled) setCategoryOptions([]);
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    }, search ? 250 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [isActive, categoryInput, isCategoryMenuOpen]);

  const close = () => {
    if (isDialog) onOpenChange?.(false);
    else onCancel?.();
  };

  const validateTitleLanguage = async (
    value: string,
    showDuplicateToast = true,
  ) => {
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setIsDuplicateTitle(false);
      return;
    }
    try {
      const res = await jobApiRequest.checkLanguage({
        title: trimmed,
        excludeJobId: job?.id,
      });
      if (res.data && !res.data.title.isEnglish) {
        form.setError("title", {
          type: "custom",
          message: t("titleMustBeEnglish"),
        });
      } else if (
        form.formState.errors.title?.message === t("titleMustBeEnglish")
      ) {
        form.clearErrors("title");
      }

      if (res.data?.title?.isDuplicate || res.data?.isDuplicate) {
        setIsDuplicateTitle(true);
        if (showDuplicateToast) {
          toastWarning({ message: t("duplicateTitleToast") });
        }
      } else {
        setIsDuplicateTitle(false);
      }
    } catch {
      // ignore network errors
    }
  };

  const validateDescriptionLanguage = async (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length < 10) return;
    try {
      const res = await jobApiRequest.checkLanguage({ description: trimmed });
      if (res.data && !res.data.description.isEnglish) {
        form.setError("description", {
          type: "custom",
          message: t("descriptionMustBeEnglish"),
        });
      } else if (
        form.formState.errors.description?.message ===
        t("descriptionMustBeEnglish")
      ) {
        form.clearErrors("description");
      }
    } catch {
      // ignore network errors
    }
  };

  const executeSave = async (data: CreateJobBodyType) => {
    if (job && !canUpdate) {
      toastError({ message: t("saveFailed") });
      return;
    }
    if (!job && !canCreate) {
      toastError({ message: t("saveFailed") });
      return;
    }
    try {
      const response = job
        ? await jobApiRequest.updateJob(job.id, data)
        : await jobApiRequest.createJob(data);
      if (!response.success) throw new Error(t("saveFailed"));
      onSaved({
        ...response.data,
        skills: selectedSkills.map((skill) => ({
          jobId: response.data.id,
          skillId: skill.id,
          skill: { name: skill.name },
        })),
      });
      toastSuccess({ message: job ? t("updated") : t("created") });
      setIsConfirmUpdateOpen(false);
      setPendingUpdateData(null);
      if (isDialog) {
        onOpenChange?.(false);
        form.reset();
      }
    } catch (error) {
      if (error instanceof ApiFail) {
        handleErrorApi({ error: error.response, setError: form.setError });
        const firstDetail = error.response?.error?.details?.[0]?.message;
        if (firstDetail) {
          toastError({ message: firstDetail });
        }
      } else {
        toastError({ message: t("saveFailed") });
      }
    }
  };

  const submit = async (data: CreateJobBodyType) => {
    if (!isJobEditable) {
      toastError({
        message: t("cannotEditStatus", { status: job?.status ?? "" }),
      });
      return;
    }

    try {
      const langCheck = await jobApiRequest.checkLanguage({
        title: data.title,
        description: data.description,
        excludeJobId: job?.id,
      });

      if (langCheck.data && !langCheck.data.isEnglish) {
        if (!langCheck.data.title.isEnglish) {
          form.setError("title", {
            type: "custom",
            message: t("titleMustBeEnglish"),
          });
        }
        if (!langCheck.data.description.isEnglish) {
          form.setError("description", {
            type: "custom",
            message: t("descriptionMustBeEnglish"),
          });
        }
        const firstMessage = !langCheck.data.title.isEnglish
          ? t("titleMustBeEnglish")
          : t("descriptionMustBeEnglish");
        toastError({ message: firstMessage });
        return;
      }

      const duplicate = Boolean(
        langCheck.data?.isDuplicate ||
          langCheck.data?.title?.isDuplicate ||
          hasDuplicateTitle,
      );
      if (duplicate) {
        if (!hasDuplicateTitle) {
          toastWarning({ message: t("duplicateTitleToast") });
        }
        setIsDuplicateTitle(true);
      }

      // Khi Client nhấn Save Changes, nếu Job đã có Proposal, hiển thị xác nhận
      if (Boolean(job) && proposalsCount > 0) {
        setPendingUpdateData(data);
        setIsConfirmUpdateOpen(true);
        return;
      }

      await executeSave(data);
    } catch (error) {
      if (error instanceof ApiFail) {
        handleErrorApi({ error: error.response, setError: form.setError });
        const firstDetail = error.response?.error?.details?.[0]?.message;
        if (firstDetail) {
          toastError({ message: firstDetail });
        }
      } else {
        toastError({ message: t("saveFailed") });
      }
    }
  };

  const onInvalid = (errors: FieldErrors<JobFormValues>) => {
    const message = getFirstErrorMessage(errors) ?? t("formInvalid");
    toastError({ message });
  };

  const fields = (
    <FieldGroup className="space-y-4 font-sans">
      {!isJobEditable && (
        <div className="flex items-center gap-2.5 rounded-none border border-rose-500/30 bg-rose-50 p-4 font-sans text-xs text-rose-800 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertTriangle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <p className="font-medium">
            {t("cannotEditStatus", { status: job?.status ?? "" })}
          </p>
        </div>
      )}
      <Controller
        name="title"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <div className="flex items-center justify-between">
              <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("titleLabel")}
              </FieldLabel>
              <span className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {t("englishOnlyBadge")}
              </span>
            </div>
            <Input
              {...field}
              aria-invalid={fieldState.invalid}
              placeholder={t("titlePlaceholder")}
              className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-sans text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
              onBlur={(e) => {
                field.onBlur();
                const trimmed = e.target.value.trim().toLowerCase();
                const matchedLocally =
                  Boolean(trimmed) &&
                  allExistingJobs.some(
                    (item) => item.id !== job?.id && item.title === trimmed,
                  );
                if (matchedLocally) {
                  setIsDuplicateTitle(true);
                  toastWarning({ message: t("duplicateTitleToast") });
                }
                void validateTitleLanguage(e.target.value, !matchedLocally);
              }}
            />
            {hasDuplicateTitle && (
              <div className="flex items-start gap-2 rounded-none border border-amber-500/30 bg-amber-50 p-3 font-sans text-xs text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300">
                <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    {t("duplicateTitleWarningTitle")}
                  </p>
                  <p className="leading-relaxed">
                    {t("duplicateTitleWarningDesc")}
                  </p>
                </div>
              </div>
            )}
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Controller
        name="description"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <div className="flex items-center justify-between">
              <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("descriptionLabel")}
              </FieldLabel>
              <span className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]">
                {t("englishOnlyBadge")}
              </span>
            </div>
            <Textarea
              {...field}
              value={field.value ?? ""}
              aria-invalid={fieldState.invalid}
              className="min-h-32 rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-4 font-sans text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
              placeholder={t("descriptionPlaceholder")}
              onBlur={(e) => {
                field.onBlur();
                validateDescriptionLanguage(e.target.value);
              }}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          name="budgetMin"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">{t("minBudgetLabel")}</FieldLabel>
              <Input
                type="text"
                inputMode="decimal"
                value={field.value ?? ""}
                onFocus={(e) => e.target.select()}
                onChange={(event) => {
                  let val = event.target.value.replace(/[^\d.]/g, "");
                  if (/^0\d/.test(val)) {
                    val = val.replace(/^0+/, "");
                    if (val === "") val = "0";
                  }
                  field.onChange(
                    val === ""
                      ? null
                      : Number(val),
                  );
                }}
                aria-invalid={fieldState.invalid}
                placeholder={t("minBudgetPlaceholder")}
                className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-mono text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="budgetMax"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">{t("maxBudgetLabel")}</FieldLabel>
              <Input
                type="text"
                inputMode="decimal"
                value={field.value ?? ""}
                onFocus={(e) => e.target.select()}
                onChange={(event) => {
                  let val = event.target.value.replace(/[^\d.]/g, "");
                  if (/^0\d/.test(val)) {
                    val = val.replace(/^0+/, "");
                    if (val === "") val = "0";
                  }
                  field.onChange(
                    val === ""
                      ? null
                      : Number(val),
                  );
                }}
                aria-invalid={fieldState.invalid}
                placeholder={t("maxBudgetPlaceholder")}
                className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-mono text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </div>
      {/* Hình thức tuyển + số lượng cần tuyển */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          name="hiringType"
          control={form.control}
          render={({ field, fieldState }) => {
            const isSingleSelected = field.value === "SINGLE";
            return (
              <Field
                data-invalid={fieldState.invalid}
                className={isSingleSelected ? "sm:col-span-2" : undefined}
              >
                <FieldLabel className="text-xs font-semibold text-foreground font-sans">
                  {t("hiringTypeLabel")}
                </FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {(["SINGLE", "MULTIPLE"] as const).map((option) => {
                    const isSelected = field.value === option;
                    const isOptionDisabled =
                      option === "SINGLE" &&
                      Boolean(job?.positionsFilled && job.positionsFilled > 1);

                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={isOptionDisabled}
                        title={
                          isOptionDisabled
                            ? t("cannotSwitchToSingleHint", {
                                filled: job?.positionsFilled ?? 0,
                              })
                            : undefined
                        }
                        aria-pressed={isSelected}
                        onClick={() => {
                          if (isOptionDisabled) return;
                          field.onChange(option);
                          if (option === "SINGLE") {
                            form.setValue(
                              "positionsRequired",
                              MIN_JOB_POSITIONS_REQUIRED,
                            );
                            form.clearErrors("positionsRequired");
                          } else {
                            const currentVal =
                              form.getValues("positionsRequired");
                            const minVal = Math.max(
                              MIN_MULTIPLE_JOB_POSITIONS_REQUIRED,
                              job?.positionsFilled ?? 0,
                            );
                            if (
                              currentVal == null ||
                              currentVal < minVal
                            ) {
                              form.setValue("positionsRequired", minVal);
                            }
                          }
                        }}
                        className={`cursor-pointer rounded-none border px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          isSelected
                            ? "border-[#090a0c] bg-[#090a0c] text-[#fafafa] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                            : "border-[#090a0c]/15 bg-[#f4f5f7] text-[#090a0c] hover:bg-[#e8eaee] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
                        }`}
                      >
                        {option === "SINGLE"
                          ? t("hiringTypeSingleTitle")
                          : t("hiringTypeMultipleTitle")}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground font-sans">
                  {field.value === "SINGLE"
                    ? t("hiringTypeSingleDesc")
                    : t("hiringTypeMultipleDesc")}
                </p>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            );
          }}
        />
        {form.watch("hiringType") === "MULTIPLE" ? (
          <Controller
            name="positionsRequired"
            control={form.control}
            render={({ field, fieldState }) => {
              const minPositions = Math.max(
                MIN_MULTIPLE_JOB_POSITIONS_REQUIRED,
                job?.positionsFilled ?? 0,
              );
              const maxPositions = MAX_JOB_POSITIONS_REQUIRED;
              const numericValue =
                typeof field.value === "number" && Number.isFinite(field.value)
                  ? field.value
                  : null;
              const canDecrease =
                numericValue !== null && numericValue > minPositions;
              const canIncrease =
                numericValue === null || numericValue < maxPositions;

              return (
                <Field data-invalid={fieldState.invalid}>
                  <div className="flex items-center justify-between">
                    <FieldLabel className="text-xs font-semibold text-foreground font-sans">
                      {t("positionsLabel")}
                    </FieldLabel>
                    {job?.positionsFilled && job.positionsFilled > 0 ? (
                      <span className="text-[11px] font-medium text-[#0069D3] dark:text-blue-300 font-sans">
                        {t("positionsFilledNote", {
                          filled: job.positionsFilled,
                        })}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={t("positionsDecrease")}
                      disabled={!canDecrease}
                      onClick={() => {
                        const next = Math.max(
                          minPositions,
                          (numericValue ?? minPositions) - 1,
                        );
                        field.onChange(next);
                      }}
                      className="size-10 shrink-0 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] hover:bg-[#e8eaee] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/12 dark:bg-[#1a1d21] dark:hover:bg-[#23272c]"
                    >
                      <Minus className="size-4" />
                    </Button>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={field.value ?? ""}
                      onFocus={(e) => e.target.select()}
                      onBlur={() => {
                        if (numericValue !== null) {
                          const clamped = Math.min(
                            maxPositions,
                            Math.max(minPositions, numericValue),
                          );
                          if (clamped !== numericValue) {
                            field.onChange(clamped);
                          }
                        }
                        field.onBlur();
                      }}
                      onChange={(event) => {
                        if (event.target.value === "") {
                          field.onChange(null);
                          return;
                        }
                        // Chỉ cho phép nhập số nguyên >= 1, chặn số < 1 (0, số âm) và ký tự không phải số.
                        const val = event.target.value.replace(/[^\d]/g, "").replace(/^0+/, "");
                        if (!val) {
                          return;
                        }
                        const parsed = Number(val);
                        if (parsed < MIN_JOB_POSITIONS_REQUIRED) {
                          return;
                        }
                        field.onChange(parsed);
                      }}
                      aria-invalid={fieldState.invalid}
                      placeholder={t("positionsPlaceholder")}
                      className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 text-center font-mono text-xs font-semibold outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={t("positionsIncrease")}
                      disabled={!canIncrease}
                      onClick={() => {
                        const base =
                          numericValue === null
                            ? minPositions - 1
                            : numericValue;
                        const next = Math.min(maxPositions, base + 1);
                        field.onChange(next);
                      }}
                      className="size-10 shrink-0 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] hover:bg-[#e8eaee] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/12 dark:bg-[#1a1d21] dark:hover:bg-[#23272c]"
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>
                  <p className="font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    {t("positionsMultipleHint", {
                      min: minPositions,
                      max: maxPositions,
                    })}
                  </p>
                  {numericValue !== null && numericValue > 1 ? (
                    <div className="flex items-start gap-2 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/5 p-3 font-sans text-xs text-[#0055AC] dark:border-[#388efa]/30 dark:bg-[#388efa]/10 dark:text-[#388efa]">
                      <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-[#0069D3] dark:text-blue-300" />
                      <p className="leading-relaxed">
                        {t("positionsConfirmInfo", { count: numericValue })}
                      </p>
                    </div>
                  ) : null}
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              );
            }}
          />
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          name="deadline"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs font-semibold text-foreground font-sans">
                {t("deadlineLabel")}
              </FieldLabel>
              <Input
                type="date"
                value={toDateInputValue(field.value)}
                onChange={(event) =>
                  field.onChange(
                    event.target.value
                      ? new Date(toEndOfDayIso(event.target.value))
                      : null,
                  )
                }
                aria-invalid={fieldState.invalid}
                className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-mono text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
              />
              <p className="font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("deadlineHint")}
              </p>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="expiryDate"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("expiryLabel")}
              </FieldLabel>
              <Input
                type="date"
                value={toDateInputValue(field.value)}
                onChange={(event) =>
                  field.onChange(
                    event.target.value
                      ? new Date(toEndOfDayIso(event.target.value))
                      : null,
                  )
                }
                aria-invalid={fieldState.invalid}
                className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-mono text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
              />
              <p className="font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("expiryHint")}
              </p>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </div>
      <Controller
        name="skills"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">{t("skillsLabel")}</FieldLabel>
            <div ref={skillPickerRef} className="relative">
              <Input
                value={skillInput}
                onFocus={() => setIsSkillMenuOpen(true)}
                onChange={(event) => {
                  setSkillInput(event.target.value);
                  setIsSkillMenuOpen(true);
                }}
                placeholder={t("skillsPlaceholder")}
                aria-invalid={fieldState.invalid}
                className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-sans text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
              />
              {isSkillMenuOpen && skillOptions.length > 0 && (
                <div className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1.5 dark:border-white/12 dark:bg-[#121416]">
                  {skillOptions
                    .filter((skill) => !field.value.includes(skill.id))
                    .map((skill) => (
                      <button
                        key={skill.id}
                        type="button"
                        className="block w-full cursor-pointer rounded-none px-3.5 py-2 text-left font-sans text-xs font-medium transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                        onClick={() => {
                          field.onChange([...field.value, skill.id]);
                          setSelectedSkills((current) => [...current, skill]);
                          setSkillInput("");
                          setIsSkillMenuOpen(false);
                        }}
                      >
                        {skill.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
            <p className="font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("skillsHint")}
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedSkills.map((skill) => (
                <Badge
                  key={skill.id}
                  className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3 py-1 font-mono text-[11px] font-medium text-[#090a0c] hover:bg-[#e8eaee] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
                >
                  {skill.name}
                  <button
                    type="button"
                    className="ml-1 cursor-pointer"
                    onClick={() => {
                      field.onChange(
                        field.value.filter((id) => id !== skill.id),
                      );
                      setSelectedSkills((current) =>
                        current.filter((item) => item.id !== skill.id),
                      );
                    }}
                  >
                    <X className="size-3 text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]" />
                  </button>
                </Badge>
              ))}
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Controller
        name="jobCategories"
        control={form.control}
        render={({ field, fieldState }) => {
          const hasSelectedCategory = field.value.length >= 1;
          const availableCategories = categoryOptions.filter(
            (jobCategory) => !field.value.includes(jobCategory.id),
          );

          return (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">{t("categoriesLabel")}</FieldLabel>
              <div ref={categoryPickerRef} className="relative">
                <Input
                  value={categoryInput}
                  disabled={hasSelectedCategory}
                  onFocus={() => {
                    if (!hasSelectedCategory) setIsCategoryMenuOpen(true);
                  }}
                  onChange={(event) => {
                    setCategoryInput(event.target.value);
                    setIsCategoryMenuOpen(true);
                  }}
                  placeholder={
                    hasSelectedCategory
                      ? t("categoriesSelected")
                      : t("categoriesPlaceholder")
                  }
                  aria-invalid={fieldState.invalid}
                  className="h-10 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-4 font-sans text-xs font-normal outline-none focus-visible:border-[#0069d3] focus-visible:ring-0 disabled:opacity-60 dark:border-white/12 dark:bg-[#1a1d21]"
                />
                {!hasSelectedCategory &&
                isCategoryMenuOpen &&
                (categoriesLoading || availableCategories.length > 0) ? (
                  <div className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1.5 dark:border-white/12 dark:bg-[#121416]">
                    {categoriesLoading ? (
                      <p className="px-3.5 py-2 font-sans text-xs font-normal text-[#686c72] dark:text-[#9a9fa5]">
                        {t("categoriesLoading")}
                      </p>
                    ) : (
                      availableCategories.map((jobCategory) => (
                        <button
                          key={jobCategory.id}
                          type="button"
                          className="block w-full cursor-pointer rounded-none px-3.5 py-2 text-left font-sans text-xs font-medium transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                          onClick={() => {
                            field.onChange([jobCategory.id]);
                            setSelectedCategories([jobCategory]);
                            setCategoryInput("");
                            setIsCategoryMenuOpen(false);
                          }}
                        >
                          {jobCategory.name}
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
              <p className="font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("categoriesHint")}
              </p>
              {!hasSelectedCategory &&
              isCategoryMenuOpen &&
              !categoriesLoading &&
              categoryOptions.length === 0 ? (
                <p className="font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {categoryInput.trim()
                    ? t("categoriesNoMatch")
                    : t("categoriesEmpty")}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {selectedCategories.map((jobCategory) => (
                  <Badge
                    key={jobCategory.id}
                    className="rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 px-3 py-1 font-mono text-[11px] font-medium text-[#0069D3] hover:bg-[#0069d3]/15 dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]"
                  >
                    {jobCategory.name}
                    <button
                      type="button"
                      className="cursor-pointer ml-1"
                      onClick={() => {
                        field.onChange([]);
                        setSelectedCategories([]);
                      }}
                    >
                      <X className="size-3 text-[#3f9225] hover:text-[#2f7319] dark:text-[#7ad75d]" />
                    </button>
                  </Badge>
                ))}
              </div>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          );
        }}
      />
    </FieldGroup>
  );

  const actions = (
    <div className="mt-6 flex justify-end gap-2 font-sans">
      <Button
        type="button"
        variant="ghost"
        className="h-10 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:bg-[#e8eaee] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
        onClick={close}
      >
        {t("cancel")}
      </Button>
      <Button
        type="submit"
        className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-6 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] transition-colors hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
        disabled={
          form.formState.isSubmitting ||
          !isJobEditable ||
          (Boolean(job) && !form.formState.isDirty)
        }
      >
        {form.formState.isSubmitting ? t("saving") : t("save")}
      </Button>
    </div>
  );

  const confirmUpdateModal = (
    <AlertDialog
      open={isConfirmUpdateOpen}
      onOpenChange={(open) => {
        if (!open && !form.formState.isSubmitting) {
          setIsConfirmUpdateOpen(false);
        }
      }}
    >
      <AlertDialogContent className="max-w-md rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-none dark:border-white/12 dark:bg-[#121416]">
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 text-[#0069D3] dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]">
              <AlertTriangle className="size-4.5" />
            </div>
            <div className="space-y-1">
              <AlertDialogTitle className="font-sans text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("confirmUpdateTitle")}
              </AlertDialogTitle>
              <p className="font-sans text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
                {t("confirmUpdateDesc", { count: proposalsCount })}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-none border border-[#0069d3]/25 bg-[#0069d3]/5 p-4 dark:border-[#388efa]/25 dark:bg-[#388efa]/10">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-none bg-[#0069D3] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-white dark:bg-[#388efa] dark:text-[#090a0c]">
                {t("existingProposalsCount", { count: proposalsCount })}
              </span>
            </div>
            <ul className="space-y-1.5 font-sans text-xs leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#0069D3] dark:text-[#388efa]">•</span>
                <span>{t("confirmUpdatePoint1")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#0069D3] dark:text-[#388efa]">•</span>
                <span>{t("confirmUpdatePoint2")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#0069D3] dark:text-[#388efa]">•</span>
                <span>{t("confirmUpdatePoint3")}</span>
              </li>
            </ul>
          </div>

          <div className="mt-2 flex flex-col gap-2">
            <button
              type="button"
              disabled={form.formState.isSubmitting}
              onClick={() => {
                if (pendingUpdateData) {
                  void executeSave(pendingUpdateData);
                }
              }}
              className="group flex w-full cursor-pointer items-center justify-between rounded-none border border-[#090a0c] bg-[#090a0c] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] transition-colors outline-none hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              <span>
                {form.formState.isSubmitting
                  ? t("saving")
                  : t("confirmUpdateAction")}
              </span>
              <ChevronRight className="size-3.5 opacity-75 transition-transform group-hover:translate-x-0.5" />
            </button>

            <AlertDialogCancel
              disabled={form.formState.isSubmitting}
              className="group m-0 flex h-auto w-full cursor-pointer items-center justify-between rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] transition-colors outline-none hover:bg-[#e8eaee] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
            >
              <div className="flex items-center gap-2">
                <X className="size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
                <span>{t("cancel")}</span>
              </div>
              <ChevronRight className="size-3.5 text-[#686c72] transition-transform group-hover:translate-x-0.5 dark:text-[#9a9fa5]" />
            </AlertDialogCancel>
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );

  const formEl = (
    <>
      <form
        onSubmit={form.handleSubmit(submit, onInvalid)}
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            e.target instanceof HTMLInputElement &&
            e.target.type !== "submit"
          ) {
            e.preventDefault();
            e.target.blur();
          }
        }}
        className="space-y-5 font-sans"
      >
        {fields}
        {isDialog ? (
          <SheetFooter className="mt-8 flex flex-row items-center justify-end gap-3 border-t border-[#090a0c]/12 pt-5 font-sans dark:border-white/10">
            <Button
              type="button"
              variant="ghost"
              className="h-10 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:bg-[#e8eaee] dark:border-white/15 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"
              onClick={close}
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-6 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] transition-colors hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              disabled={
                form.formState.isSubmitting ||
                !isJobEditable ||
                (Boolean(job) && !form.formState.isDirty)
              }
            >
              {form.formState.isSubmitting ? t("saving") : t("save")}
            </Button>
          </SheetFooter>
        ) : (
          actions
        )}
      </form>
      {confirmUpdateModal}
    </>
  );

  if (!isDialog) {
    return formEl;
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="flex w-full flex-col justify-between overflow-y-auto rounded-none border-l border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-2xl sm:p-8 md:max-w-3xl lg:max-w-4xl"
      >
        <div className="flex flex-col font-sans">
          <SheetHeader className="border-b border-[#090a0c]/12 p-0 pb-6 font-sans dark:border-white/10">
            <SheetTitle className="font-sans text-xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
              {job ? t("editTitle") : t("newTitle")}
            </SheetTitle>
            <SheetDescription className="mt-1 font-sans text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {job ? t("editDescription") : t("newDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="pt-6 font-sans">
            {formEl}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
