"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { useActionPermission } from "@/hooks/use-action-permission";
import { LivenessChallenge } from "@/components/identity/liveness-challenge";
import { ApiFail } from "@/lib/http";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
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
  Loader2,
  RotateCcw,
  Upload,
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

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmitVerification) return;
    if (!front) {
      toastError({ message: t("selectFrontFirst") });
      return;
    }
    const selfie = frames[0];
    if (!frames.length || !selfie) {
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
        liveness: frames,
      });
      const document = response.data;
      setAiError(null);
      if (document.status === VerificationStatus.REJECTED) {
        setAiError(
          mapFriendlyError(document.reviewNotes || t("aiCheckFailed")),
        );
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

  const validationPercent = VALIDATION_PERCENTS[validationStep] ?? 20;

  return (
    <form className="mt-5 space-y-5" onSubmit={submit}>
      <div className="space-y-2">
        <Label className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
          {t("documentTypeLabel")}
        </Label>
        <Select
          value={documentType}
          onValueChange={(value) => setDocumentType(value as DocumentTypeType)}
        >
          <SelectTrigger className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] dark:border-white/12 dark:bg-[#1a1d21]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
            {Object.values(DocumentType).map((value) => (
              <SelectItem key={value} value={value} className="rounded-none">
                {documentTypeLabel(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="identity-front" className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
            {t("frontImageLabel")}
          </Label>
          <Input
            id="identity-front"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none dark:border-white/12 dark:bg-[#1a1d21]"
            onChange={(event) => setFront(event.target.files?.[0] ?? null)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="identity-back" className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
            {t("backImageLabel")}
          </Label>
          <Input
            id="identity-back"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none dark:border-white/12 dark:bg-[#1a1d21]"
            onChange={(event) => setBack(event.target.files?.[0] ?? null)}
          />
        </div>
      </div>
      <p className="-mt-2 text-xs text-[#686c72] dark:text-[#9a9fa5]">
        {t("fileImageHint")}
      </p>

      <div className="space-y-2">
        <Label className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
          {t("livenessTitle")}
        </Label>
        <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("livenessHint")}</p>
        <LivenessChallenge key={scanKey} onComplete={setFrames} />
      </div>

      {submitting ? (
        <div className="space-y-3 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/5 p-4 dark:border-[#388efa]/30 dark:bg-[#388efa]/10">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-medium text-[#090a0c] dark:text-[#f0f2f5]">
              <Loader2 className="size-4 animate-spin text-[#0069d3] dark:text-[#388efa]" />
              {t("validationProgressTitle")}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#0069d3] dark:text-[#388efa]">
              {validationPercent}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]">
            <div
              className="h-full bg-[#0069d3] transition-all duration-500 dark:bg-[#388efa]"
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
                        ? "font-medium text-[#090a0c] dark:text-[#f0f2f5]"
                        : "text-[#686c72] opacity-60 dark:text-[#9a9fa5]"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                  ) : isActive ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-[#0069d3] dark:text-[#388efa]" />
                  ) : (
                    <span className="inline-block size-3.5 shrink-0 rounded-none border border-[#686c72]/40" />
                  )}
                  <span>{t(stepKey)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {aiError ? (
        <div className="space-y-2.5 rounded-none border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">{t("verificationFailedTitle")}</p>
              <p className="text-xs leading-relaxed">{aiError}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-none border-destructive/40 font-mono text-[11px] uppercase tracking-[0.06em] text-destructive hover:bg-destructive/10"
            onClick={() => {
              setAiError(null);
              setFrames([]);
              setScanKey((prev) => prev + 1);
            }}
          >
            <RotateCcw className="size-3.5" />
            {t("liveness.retake")}
          </Button>
        </div>
      ) : null}

      {canSubmitVerification && (
        <Button
          className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          disabled={submitting}
        >
          {submitting ? <Loader2 className="animate-spin" /> : <Upload />}
          {submitting ? t("verifying") : t("startVerification")}
        </Button>
      )}
    </form>
  );
}
