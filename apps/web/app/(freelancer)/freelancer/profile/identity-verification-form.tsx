"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { useActionPermission } from "@/hooks/use-action-permission";
import { LivenessChallenge } from "@/components/identity/liveness-challenge";
import { ApiFail } from "@/lib/http";
import { Button } from "@repo/ui/components/shadcn/button";
import { Label } from "@repo/ui/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  DocumentType,
  VerificationStatus,
  type DocumentTypeType,
} from "@shared/types";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";

const DOCUMENT_TYPE_KEYS = [
  "ID_CARD",
  "PASSPORT",
  "DRIVER_LICENSE",
  "RESIDENCE_PERMIT",
  "OTHER",
] as const;

const VALIDATION_STEP_KEYS = [
  "validationStepUpload",
  "validationStepOcr",
  "validationStepLiveness",
  "validationStepFaceMatch",
] as const;

const VALIDATION_PERCENTS = [20, 45, 72, 90] as const;

function IdCardUploadBox({
  id,
  label,
  file,
  onChange,
  required,
}: {
  id: string;
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
  required?: boolean;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <label
        htmlFor={id}
        className="group relative flex aspect-[1.65/1] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border/80 bg-muted/20 transition hover:border-[#0069D3]/60 hover:bg-sky-500/[0.03]"
      >
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
          required={required}
        />
        {previewUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={label}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 opacity-0 transition group-hover:opacity-100">
              <div className="flex size-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md">
                <Upload className="size-4" />
              </div>
            </div>
            <button
              type="button"
              aria-label="Remove image"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onChange(null);
              }}
              className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-slate-950/70 text-white transition hover:bg-rose-600"
            >
              <X className="size-3.5" />
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 text-center">
            <div className="relative flex items-center justify-center">
              <CreditCard className="size-11 stroke-[1.25] text-muted-foreground/45" />
              <span className="absolute -right-1.5 -bottom-1 flex size-6 items-center justify-center rounded-full bg-[#0069D3] text-white shadow-sm">
                <Upload className="size-3.5" />
              </span>
            </div>
            <span className="max-w-[180px] truncate text-xs text-muted-foreground">
              {label}
            </span>
          </div>
        )}
      </label>
    </div>
  );
}

/**
 * Form xác minh danh tính bằng AI (pipeline IDVerification):
 * ảnh mặt trước + mặt sau CCCD → selfie (frame đầu) + frames liveness
 * (thử thách webcam) → POST /identity-verifications/ai-check.
 *
 * - AI VERIFIED  → document PENDING, chờ admin duyệt (toast tương ứng).
 * - AI REJECTED  → document REJECTED kèm lý do chi tiết (face not match, ...).
 */
export function IdentityVerificationForm({
  onSubmitted,
}: {
  onSubmitted: () => void;
}) {
  const t = useTranslations("accountProfile");
  const tDocument = useTranslations("documentType");

  const { can } = useActionPermission();
  const canAiCheck = can("POST", "/api/identity-verifications/ai-check");
  const canUploadDoc = can("POST", "/api/identity-verifications/documents");
  const canSubmitVerification = canAiCheck || canUploadDoc;
  const [documentType, setDocumentType] = useState<DocumentTypeType>(
    DocumentType.ID_CARD,
  );
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [frames, setFrames] = useState<File[]>([]);
  const [scanKey, setScanKey] = useState(0);
  const [aiError, setAiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [validationStep, setValidationStep] = useState(0);

  useEffect(() => {
    if (!submitting) {
      setValidationStep(0);
      return;
    }
    setValidationStep(0);
    const interval = window.setInterval(() => {
      setValidationStep((prev) =>
        prev < VALIDATION_STEP_KEYS.length - 1 ? prev + 1 : prev,
      );
    }, 1800);
    return () => window.clearInterval(interval);
  }, [submitting]);

  const documentTypeLabel = (value: string) =>
    (DOCUMENT_TYPE_KEYS as readonly string[]).includes(value)
      ? tDocument(value)
      : value;

  const mapFriendlyError = (rawMessage: string): string => {
    const lower = rawMessage.toLowerCase();
    if (
      lower.includes("face does not match") ||
      lower.includes("face not match") ||
      lower.includes("face mismatch") ||
      lower.includes("face match too weak")
    ) {
      return t("faceNotMatchError");
    }
    if (lower.includes("multiple faces")) {
      return t("multipleFacesError");
    }
    if (lower.includes("no face detected on the id card")) {
      return t("noFaceIdError");
    }
    if (lower.includes("no face detected")) {
      return t("noFaceSelfieError");
    }
    return rawMessage;
  };

  const runVerification = async (capturedFrames: File[]) => {
    if (!canSubmitVerification || submitting) return;
    if (!front) {
      toastError({ message: t("selectFrontFirst") });
      return;
    }
    const selfie = capturedFrames[0];
    if (!capturedFrames.length || !selfie) {
      toastError({ message: t("livenessRequired") });
      return;
    }
    setAiError(null);
    setSubmitting(true);
    try {
      const response = await accountProfileApi.verifyIdentityAi({
        documentType,
        front,
        back,
        selfie,
        liveness: capturedFrames,
      });
      const document = response.data;
      setAiError(null);
      if (document.status === VerificationStatus.REJECTED) {
        setAiError(
          mapFriendlyError(document.reviewNotes || t("aiCheckFailed")),
        );
      } else if (document.status === VerificationStatus.APPROVED) {
        toastSuccess({ message: t("aiAutoApproved") });
      } else {
        toastSuccess({ message: t("aiSubmittedPending") });
      }
      onSubmitted();
    } catch (error) {
      if (error instanceof ApiFail) {
        const raw =
          error.response.error.details?.[0]?.message ?? error.message;
        setAiError(mapFriendlyError(raw));
      } else {
        setAiError(t("aiCheckFailed"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await runVerification(frames);
  };

  const validationPercent = VALIDATION_PERCENTS[validationStep] ?? 20;

  return (
    <form className="mt-5 space-y-5" onSubmit={submit}>
      <div className="space-y-2">
        <Label>{t("documentTypeLabel")}</Label>
        <Select
          value={documentType}
          onValueChange={(value) => setDocumentType(value as DocumentTypeType)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.values(DocumentType).map((value) => (
              <SelectItem key={value} value={value}>
                {documentTypeLabel(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <IdCardUploadBox
          id="identity-front"
          label={t("frontImageLabel")}
          file={front}
          onChange={setFront}
          required
        />
        <IdCardUploadBox
          id="identity-back"
          label={t("backImageLabel")}
          file={back}
          onChange={setBack}
        />
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        {t("fileImageHint")}
      </p>

      <div className="space-y-2">
        <Label>{t("livenessTitle")}</Label>
        <p className="text-xs text-muted-foreground">{t("livenessHint")}</p>
        <LivenessChallenge
          key={scanKey}
          onBeforeStart={() => {
            if (!front) {
              toastError({ message: t("selectFrontFirst") });
              return false;
            }
            return true;
          }}
          onComplete={(captured) => {
            setFrames(captured);
            void runVerification(captured);
          }}
        />
      </div>

      {submitting ? (
        <div className="space-y-3 rounded-xl border border-sky-500/30 bg-sky-500/5 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-medium text-foreground">
              <Loader2 className="size-4 animate-spin text-sky-600" />
              {t("validationProgressTitle")}
            </span>
            <span className="text-xs font-semibold text-sky-600">
              {validationPercent}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-[#0069D3] transition-all duration-500"
              style={{ width: `${validationPercent}%` }}
            />
          </div>
          <ul className="space-y-1.5 text-xs">
            {VALIDATION_STEP_KEYS.map((stepKey, idx) => {
              const isDone = idx < validationStep;
              const isActive = idx === validationStep;
              return (
                <li
                  key={stepKey}
                  className={`flex items-center gap-2 ${
                    isDone
                      ? "text-emerald-700 dark:text-emerald-300"
                      : isActive
                        ? "font-medium text-foreground"
                        : "text-muted-foreground opacity-60"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                  ) : isActive ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-sky-600" />
                  ) : (
                    <span className="inline-block size-3.5 shrink-0 rounded-full border border-muted-foreground/40" />
                  )}
                  <span>{t(stepKey)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {aiError ? (
        <div className="space-y-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">{t("verificationFailedTitle")}</p>
              <p className="text-xs leading-relaxed">{aiError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 border-destructive/40 text-xs text-destructive hover:bg-destructive/10"
              onClick={() => {
                setAiError(null);
                setFrames([]);
                setScanKey((prev) => prev + 1);
              }}
            >
              <RotateCcw className="size-3.5" />
              {t("liveness.retake")}
            </Button>
            {canSubmitVerification && frames.length > 0 && front ? (
              <Button
                type="submit"
                size="sm"
                className="gap-1.5 bg-[#0069D3] text-xs text-white hover:bg-[#005bb8]"
                disabled={submitting}
              >
                <Upload className="size-3.5" />
                {t("startVerification")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </form>
  );
}
