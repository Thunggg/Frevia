"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback, useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { adminApiRequest } from "@/apiRequests/admin";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/shadcn/table";
import { Button } from "@repo/ui/components/shadcn/button";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Separator } from "@repo/ui/components/shadcn/separator";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/shadcn/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Label } from "@repo/ui/components/shadcn/label";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastSuccess, toastError } from "@repo/ui/components/shadcn/toast";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import {
  Eye,
  User,
  Calendar,
  FileCheck,
  FileX,
  Clock,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Mail,
  ZoomIn,
  Sparkles,
  ScanFace,
  QrCode,
  FileWarning,
  Activity,
  CreditCard,
  Terminal,
} from "lucide-react";
import { useActionPermission } from "@/hooks/use-action-permission";
import { NumberedPagination } from "../../components/numbered-pagination";
import type { IdentityVerificationAdminListResponseType } from "@shared/types";

type DocumentItem = IdentityVerificationAdminListResponseType["documents"][number];

interface IdentityVerificationsTableProps {
  documents: DocumentItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  currentStatus?: string;
}

const documentTypeKeys = [
  "ID_CARD",
  "PASSPORT",
  "DRIVER_LICENSE",
  "RESIDENCE_PERMIT",
  "OTHER",
] as const;

type DocumentTypeKey = (typeof documentTypeKeys)[number];

const statusConfig: Record<
  string,
  { color: string; icon: React.ElementType }
> = {
  PENDING: {
    color:
      "border-amber-500/30 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    icon: Clock,
  },
  APPROVED: {
    color:
      "border-[#4fae2e]/30 bg-[#eaf8df] text-[#4fae2e] dark:bg-[#4fae2e]/15",
    icon: CheckCircle,
  },
  REJECTED: {
    color: "border-destructive/30 bg-destructive/10 text-destructive",
    icon: XCircle,
  },
};

type JsonRecord = Record<string, unknown>;

const asRecord = (value: unknown): JsonRecord | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;

const pickString = (obj: JsonRecord | null, key: string): string | null => {
  const val = obj?.[key];
  return typeof val === "string" && val.trim() ? val.trim() : null;
};

type NormalizedFaceBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

const parseFaceBox = (value: unknown): NormalizedFaceBox | null => {
  const rec = asRecord(value);
  if (!rec) return null;
  const x = typeof rec.x === "number" ? rec.x : null;
  const y = typeof rec.y === "number" ? rec.y : null;
  const w = typeof rec.w === "number" ? rec.w : null;
  const h = typeof rec.h === "number" ? rec.h : null;
  if (x == null || y == null || w == null || h == null || w <= 0 || h <= 0) {
    return null;
  }
  return { x, y, w, h };
};

function CroppedFaceView({
  src,
  alt,
  cropBox,
  fallback,
}: {
  src: string;
  alt: string;
  cropBox: NormalizedFaceBox | null;
  fallback: "id-portrait" | "selfie";
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) return;

      const box =
        cropBox ??
        (fallback === "id-portrait"
          ? { x: 0.04, y: 0.22, w: 0.34, h: 0.68 }
          : { x: 0.16, y: 0.1, w: 0.68, h: 0.74 });

      const sx = Math.max(0, Math.min(iw - 1, Math.round(box.x * iw)));
      const sy = Math.max(0, Math.min(ih - 1, Math.round(box.y * ih)));
      const sw = Math.max(1, Math.min(iw - sx, Math.round(box.w * iw)));
      const sh = Math.max(1, Math.min(ih - sy, Math.round(box.h * ih)));

      const outW = 320;
      const outH = 380;
      canvas.width = outW;
      canvas.height = outH;
      ctx.clearRect(0, 0, outW, outH);

      const scale = Math.min(outW / sw, outH / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (outW - dw) / 2;
      const dy = (outH - dh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    };
    img.onerror = () => {
      if (active) setFailed(true);
    };
    img.src = src;
    return () => {
      active = false;
    };
  }, [src, cropBox, fallback]);

  if (failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className="mx-auto max-h-[55vh] w-full rounded-lg bg-background object-contain"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      className="mx-auto h-[340px] w-full max-w-[300px] rounded-lg bg-background object-contain"
    />
  );
}

function AiCheckPill({
  label,
  value,
  positiveValues,
  forcePositive = false,
}: {
  label: string;
  value: string | null;
  positiveValues: string[];
  forcePositive?: boolean;
}) {
  const normalized = (value ?? "").toUpperCase();
  const isPositive =
    (forcePositive && Boolean(normalized)) ||
    (Boolean(normalized) &&
      positiveValues.some(
        (p) => normalized === p || normalized.startsWith(`${p} (`),
      ));
  const isWarning =
    normalized &&
    !isPositive &&
    normalized !== "DISABLED" &&
    normalized !== "NOT_PROVIDED";

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs">
      <span className="truncate text-muted-foreground">{label}</span>
      <Badge
        variant="outline"
        className={`shrink-0 ${
          isPositive
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            : isWarning
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-border bg-muted text-muted-foreground"
        }`}
      >
        {value || "N/A"}
      </Badge>
    </div>
  );
}

const formatDob = (raw: string | null): string | null => {
  if (!raw) return null;
  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(0, 2)}/${raw.slice(2, 4)}/${raw.slice(4, 8)}`;
  }
  return raw;
};

const computeAgeFromDateStr = (raw: string | null): number | null => {
  if (!raw) return null;
  let day: number;
  let month: number;
  let year: number;
  if (/^\d{8}$/.test(raw)) {
    day = Number(raw.slice(0, 2));
    month = Number(raw.slice(2, 4));
    year = Number(raw.slice(4, 8));
  } else {
    const m = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!m) return null;
    day = Number(m[1]);
    month = Number(m[2]);
    year = Number(m[3]);
  }
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const now = new Date();
  let age = now.getFullYear() - year;
  if (
    now.getMonth() + 1 < month ||
    (now.getMonth() + 1 === month && now.getDate() < day)
  ) {
    age -= 1;
  }
  return age >= 0 && age < 130 ? age : null;
};

export function IdentityVerificationsTable({
  documents,
  pagination,
  currentStatus,
}: IdentityVerificationsTableProps) {
  const locale = useLocale();
  const t = useTranslations("adminIdentityVerifications");
  const tCommon = useTranslations("adminCommon");
  const tDocumentType = useTranslations("documentType");
  const router = useRouter();
  const { can } = useActionPermission();
  const [viewing, setViewing] = useState<DocumentItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [acting, setActing] = useState<"approve" | "reject" | null>(null);
  const [zoomSide, setZoomSide] = useState<"front" | "back" | "selfie" | null>(
    null,
  );
  const [compareOpen, setCompareOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const statusLabel = (status: string) => {
    if (status === "PENDING") return tCommon("pending");
    if (status === "APPROVED") return tCommon("approved");
    return tCommon("rejected");
  };

  const documentTypeLabel = (value: string) =>
    documentTypeKeys.includes(value as DocumentTypeKey)
      ? tDocumentType(value as DocumentTypeKey)
      : value;

  const handleTabChange = useCallback(
    (value: string) => {
      const params = new URLSearchParams();
      if (value && value !== "all") params.set("status", value);
      router.push(`?${params.toString()}`);
    },
    [router],
  );

  const openDetail = (document: DocumentItem) => {
    setViewing(document);
    setReviewNotes(document.reviewNotes ?? "");
    setActing(null);
    setZoomSide(null);
  };

  const handleAction = async (
    document: DocumentItem,
    action: "approve" | "reject",
  ) => {
    setActing(action);
    try {
      if (action === "approve") {
        await adminApiRequest.approveIdentityVerification(
          document.id,
          reviewNotes.trim() || null,
        );
        toastSuccess({ message: t("approvedToast") });
      } else {
        await adminApiRequest.rejectIdentityVerification(
          document.id,
          reviewNotes.trim() || null,
        );
        toastSuccess({ message: t("rejectedToast") });
      }
      setViewing(null);
      router.refresh();
    } catch {
      toastError({ message: t("actionFailed") });
    } finally {
      setActing(null);
    }
  };

  const appendQuickReason = (reason: string) => {
    setReviewNotes((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return reason;
      if (trimmed.includes(reason)) return trimmed;
      return `${trimmed}\n- ${reason}`;
    });
  };

  const displayStatus = currentStatus || "all";

  return (
    <div className="space-y-4">
      <Tabs value={displayStatus} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="all">{tCommon("all")}</TabsTrigger>
          <TabsTrigger value="PENDING">{tCommon("pending")}</TabsTrigger>
          <TabsTrigger value="APPROVED">{tCommon("approved")}</TabsTrigger>
          <TabsTrigger value="REJECTED">{tCommon("rejected")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-16">{tCommon("id")}</TableHead>
              <TableHead>{tCommon("name")}</TableHead>
              <TableHead>{t("colDocumentType")}</TableHead>
              <TableHead>{t("colIdNumber")}</TableHead>
              <TableHead>{t("colAiCheck")}</TableHead>
              <TableHead>{tCommon("status")}</TableHead>
              <TableHead>{t("colSubmitted")}</TableHead>
              <TableHead className="w-20 text-right">
                {tCommon("actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-12 text-center text-muted-foreground"
                >
                  {t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              documents.map((document) => {
                const config = statusConfig[document.status];
                const StatusIcon = config?.icon ?? Clock;
                const canViewDetail = can(
                  "GET",
                  `/api/admin/identity-verifications/${document.id}`,
                );
                const scorePercent =
                  typeof document.aiScore === "number"
                    ? Math.round(document.aiScore * 100)
                    : null;

                return (
                  <TableRow
                    key={document.id}
                    className={`group ${canViewDetail ? "cursor-pointer hover:bg-muted/40" : ""}`}
                    onClick={() => canViewDetail && openDetail(document)}
                  >
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        #{document.id}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-8 w-8 border">
                          <AvatarImage
                            src={
                              document.user.profile?.avatarUrl ?? undefined
                            }
                          />
                          <AvatarFallback className="text-[11px]">
                            <User className="h-3.5 w-3.5" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {document.user.profile?.displayName ??
                              `User #${document.user.id}`}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {document.user.email}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {documentTypeLabel(document.documentType)}
                    </TableCell>
                    <TableCell>
                      {document.identityNumber ? (
                        <span className="font-mono text-xs font-medium text-foreground">
                          {document.identityNumber}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {document.aiStatus || scorePercent != null ? (
                        <div className="flex items-center gap-1.5">
                          {document.aiStatus ? (
                            <Badge
                              variant="outline"
                              className={
                                document.aiStatus === "VERIFIED"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
                                  : "border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300"
                              }
                            >
                              {document.aiStatus}
                            </Badge>
                          ) : null}
                          {scorePercent != null ? (
                            <span
                              className={`text-xs font-semibold tabular-nums ${
                                scorePercent >= 30
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-destructive"
                              }`}
                            >
                              {scorePercent}%
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`${config?.color} border`}
                      >
                        <StatusIcon className="mr-1 h-3 w-3" />
                        {statusLabel(document.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {formatDate(document.createdAt, locale)}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end">
                        {canViewDetail ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openDetail(document)}
                            aria-label={t("viewRequestLabel", {
                              id: document.id,
                            })}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {pagination.totalPages > 1 && (
        <NumberedPagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
        />
      )}

      {/* Detailed eKYC Review Dialog */}
      <Dialog
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
      >
        <DialogContent className="max-h-[90vh] w-[95vw] max-w-5xl overflow-x-hidden overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8">
              <ShieldCheck className="h-5 w-5 text-[#4fae2e]" />
              {t("dialogTitle", { id: viewing?.id ?? "" })}
            </DialogTitle>
          </DialogHeader>

          {viewing &&
            (() => {
              const canViewFile = can(
                "GET",
                `/api/admin/identity-verifications/${viewing.id}/file`,
              );
              const canApprove = can(
                "PATCH",
                `/api/admin/identity-verifications/${viewing.id}/approve`,
              );
              const canReject = can(
                "PATCH",
                `/api/admin/identity-verifications/${viewing.id}/reject`,
              );

              const aiSummary = asRecord(viewing.aiSummary);
              const aiSelfie = asRecord(viewing.aiSelfieSummary);
              const qr = asRecord(aiSummary?.qr);
              const qrFields = asRecord(qr?.fields);
              const qrConsistency = asRecord(aiSummary?.qr_consistency);
              const tamper = asRecord(aiSummary?.tamper);
              const passiveLiveness = asRecord(aiSelfie?.passive_liveness);
              const activeLiveness = asRecord(aiSelfie?.active_liveness);
              const faceMatch = asRecord(aiSelfie?.face_match);

              const fullName = pickString(qrFields, "full_name");
              const rawDob = pickString(qrFields, "dob");
              const dob = formatDob(rawDob);
              const age = computeAgeFromDateStr(rawDob);
              const gender = pickString(qrFields, "gender");
              const issueDate = formatDob(pickString(qrFields, "issue_date"));
              const nativePlace = pickString(qrFields, "native_place");
              const legacyId = pickString(qrFields, "legacy_id");
              const idNumber =
                viewing.identityNumber ??
                pickString(qrFields, "document_number") ??
                pickString(aiSummary, "ocr_document_number");
              const docQuality = asRecord(aiSummary?.document_quality);
              const frontBlur =
                typeof docQuality?.front_blur_var === "number"
                  ? Math.round(docQuality.front_blur_var)
                  : null;
              const backBlur =
                typeof docQuality?.back_blur_var === "number"
                  ? Math.round(docQuality.back_blur_var)
                  : null;
              const tamperScore =
                typeof tamper?.tamper_score === "number"
                  ? `${Math.round(tamper.tamper_score * 100)}%`
                  : null;
              const selfieUrl = pickString(aiSelfie, "fileUrl");
              const selfieFaceCount =
                typeof aiSelfie?.selfie_face_count === "number"
                  ? aiSelfie.selfie_face_count
                  : null;

              const score =
                typeof viewing.aiScore === "number"
                  ? viewing.aiScore
                  : typeof faceMatch?.match_score === "number"
                    ? (faceMatch.match_score as number)
                    : null;
              const scorePercent =
                score != null ? Math.min(100, Math.max(0, Math.round(score * 100))) : null;
              const faceMatchStatus = pickString(faceMatch, "status");
              const hasAiData = Boolean(
                viewing.aiStatus ||
                  score != null ||
                  viewing.aiError ||
                  aiSummary ||
                  aiSelfie,
              );

              const quickReasons = [
                t("quickReasonBlurry"),
                t("quickReasonMismatch"),
                t("quickReasonMissingBack"),
                t("quickReasonExpired"),
              ];

              return (
                <div className="space-y-5">
                  {/* Top Applicant Header Card */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/30 p-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-11 w-11 border">
                        <AvatarImage
                          src={viewing.user.profile?.avatarUrl ?? undefined}
                        />
                        <AvatarFallback>
                          <User className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {viewing.user.profile?.displayName ??
                            `User #${viewing.user.id}`}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {viewing.user.email}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {t("submittedAt", {
                              date: formatDateTime(viewing.createdAt, locale),
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className="border-border bg-background"
                      >
                        {documentTypeLabel(viewing.documentType)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`${statusConfig[viewing.status]?.color} border`}
                      >
                        {statusLabel(viewing.status)}
                      </Badge>
                    </div>
                  </div>

                  {/* Two-column Workspace */}
                  <div className="grid gap-5 lg:grid-cols-12">
                    {/* Left Column: Document Photos & Frontal Selfie */}
                    <div className="min-w-0 space-y-4 lg:col-span-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t("documentHeading")}
                        </p>
                        <div className="flex items-center gap-2">
                          {canViewFile && selfieUrl ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1.5 px-2.5 text-xs"
                              onClick={() => setCompareOpen(true)}
                            >
                              <ScanFace className="h-3.5 w-3.5 text-sky-500" />
                              {t("compareFacesBtn")}
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      {canViewFile ? (
                        <div className="space-y-3">
                          {/* Side-by-side: Front CCCD + Frontal Selfie */}
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <figure className="space-y-1.5">
                              <figcaption className="text-xs font-medium text-muted-foreground">
                                {t("frontLabel")}
                              </figcaption>
                              <button
                                type="button"
                                className="group relative block w-full overflow-hidden rounded-xl border bg-muted/30 transition hover:border-[#4fae2e]/60"
                                onClick={() => setZoomSide("front")}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={viewing.fileUrl}
                                  alt={t("frontAlt")}
                                  className="h-[190px] w-full object-contain"
                                />
                                <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[11px] text-white opacity-0 transition group-hover:opacity-100">
                                  <ZoomIn className="h-3 w-3" />
                                  Zoom
                                </span>
                              </button>
                            </figure>

                            <figure className="space-y-1.5">
                              <figcaption className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                                <span className="truncate">{t("selfieLabel")}</span>
                                {selfieFaceCount != null ? (
                                  <Badge
                                    variant="outline"
                                    className={`shrink-0 ${
                                      selfieFaceCount === 1
                                        ? "border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300"
                                        : "border-destructive/30 bg-destructive/10 text-[10px] text-destructive"
                                    }`}
                                  >
                                    {selfieFaceCount} face{selfieFaceCount !== 1 ? "s" : ""}
                                  </Badge>
                                ) : null}
                              </figcaption>
                              {selfieUrl ? (
                                <button
                                  type="button"
                                  className="group relative block w-full overflow-hidden rounded-xl border bg-slate-950/5 transition hover:border-[#4fae2e]/60"
                                  onClick={() => setZoomSide("selfie")}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={selfieUrl}
                                    alt={t("selfieAlt")}
                                    className="h-[190px] w-full object-contain"
                                  />
                                  <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[11px] text-white opacity-0 transition group-hover:opacity-100">
                                    <ZoomIn className="h-3 w-3" />
                                    Zoom
                                  </span>
                                </button>
                              ) : (
                                <div className="flex h-[190px] items-center justify-center rounded-xl border border-dashed bg-muted/20 p-3 text-center text-xs text-muted-foreground">
                                  {t("selfieMissing")}
                                </div>
                              )}
                            </figure>
                          </div>

                          {/* Back CCCD below (optional) */}
                          {viewing.backFileUrl ? (
                            <figure className="space-y-1.5">
                              <figcaption className="text-xs font-medium text-muted-foreground">
                                {t("backLabel")}
                              </figcaption>
                              <button
                                type="button"
                                className="group relative block w-full overflow-hidden rounded-xl border bg-muted/30 transition hover:border-[#4fae2e]/60"
                                onClick={() => setZoomSide("back")}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={viewing.backFileUrl}
                                  alt={t("backAlt")}
                                  className="max-h-[210px] w-full object-contain"
                                />
                                <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[11px] text-white opacity-0 transition group-hover:opacity-100">
                                  <ZoomIn className="h-3 w-3" />
                                  Zoom
                                </span>
                              </button>
                            </figure>
                          ) : null}
                          <p className="text-[11px] text-muted-foreground">
                            {t("zoomHint")}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5 rounded-xl border border-dashed bg-muted/20 p-6 text-center">
                          <ShieldCheck className="mx-auto h-6 w-6 text-muted-foreground" />
                          <p className="text-xs font-medium text-foreground">
                            {t("noFilePermissionTitle")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {t("noFilePermissionDesc")}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Right Column: AI Scorecard + Extracted Info + Decision */}
                    <div className="min-w-0 space-y-4 lg:col-span-7">
                      {/* Extracted OCR / QR Identity Info */}
                      <div className="space-y-2.5 rounded-xl border bg-muted/20 p-4">
                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          <CreditCard className="h-3.5 w-3.5" />
                          {t("ocrInfoHeading")}
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                          <div className="min-w-0 rounded-lg border bg-background p-2.5">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("idNumberLabel")}
                            </span>
                            <span className="mt-0.5 block break-all font-mono font-semibold text-foreground">
                              {idNumber || "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("legacyIdLabel")}
                            </span>
                            <span className="mt-0.5 block break-all font-mono font-medium text-foreground">
                              {legacyId || "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5 sm:col-span-2">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("fullNameLabel")}
                            </span>
                            <span className="mt-0.5 block break-words font-semibold text-foreground">
                              {fullName || "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("dobLabel")}
                            </span>
                            <span className="mt-0.5 block font-medium text-foreground">
                              {dob
                                ? age != null
                                  ? `${dob} (${t("ageSuffix", { age })})`
                                  : dob
                                : "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("genderLabel")}
                            </span>
                            <span className="mt-0.5 block font-medium text-foreground">
                              {gender || "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("issueDateLabel")}
                            </span>
                            <span className="mt-0.5 block font-medium text-foreground">
                              {issueDate || "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("docQualityLabel")}
                            </span>
                            <span className="mt-0.5 block font-mono font-medium text-foreground">
                              {frontBlur != null || backBlur != null
                                ? `${frontBlur ?? "—"} / ${backBlur ?? "—"}`
                                : "—"}
                            </span>
                          </div>
                          <div className="min-w-0 rounded-lg border bg-background p-2.5 sm:col-span-2">
                            <span className="block text-[11px] text-muted-foreground">
                              {t("nativePlaceLabel")}
                            </span>
                            <span className="mt-0.5 block break-words font-medium text-foreground">
                              {nativePlace || "—"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* AI Verification Scorecard */}
                      <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                            {t("aiChecksHeading")}
                          </span>
                          {viewing.aiStatus ? (
                            <Badge
                              variant="outline"
                              className={
                                viewing.aiStatus === "VERIFIED"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : "border-destructive/30 bg-destructive/10 text-destructive"
                              }
                            >
                              {viewing.aiStatus}
                            </Badge>
                          ) : null}
                        </div>

                        {hasAiData ? (
                          <>
                            {scorePercent != null ? (
                              <div className="space-y-1.5 rounded-lg border bg-background p-3">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                                    <ScanFace className="h-3.5 w-3.5 text-sky-500" />
                                    {t("aiScoreLabel")}
                                  </span>
                                  <span
                                    className={`font-semibold tabular-nums ${
                                      scorePercent >= 30
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-destructive"
                                    }`}
                                  >
                                    {scorePercent}%{" "}
                                    {faceMatchStatus ? `(${faceMatchStatus})` : ""}
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className={`h-full transition-all ${
                                      scorePercent >= 30
                                        ? "bg-emerald-500"
                                        : "bg-destructive"
                                    }`}
                                    style={{ width: `${scorePercent}%` }}
                                  />
                                </div>
                              </div>
                            ) : null}

                            <div className="grid gap-2 sm:grid-cols-2">
                              <AiCheckPill
                                label={t("passiveLivenessLabel")}
                                value={pickString(passiveLiveness, "status")}
                                positiveValues={["PASS", "SIMPLE_OK"]}
                              />
                              <AiCheckPill
                                label={t("activeLivenessLabel")}
                                value={pickString(activeLiveness, "status")}
                                positiveValues={["PASS"]}
                              />
                              <AiCheckPill
                                label={t("qrCheckLabel")}
                                value={pickString(qrConsistency, "status")}
                                positiveValues={["MATCH", "PARTIAL_MATCH"]}
                              />
                              <AiCheckPill
                                label={t("tamperCheckLabel")}
                                value={
                                  pickString(tamper, "status")
                                    ? tamperScore
                                      ? `${pickString(tamper, "status")} (${tamperScore})`
                                      : pickString(tamper, "status")
                                    : null
                                }
                                positiveValues={["OK", "CLEAN", "AUTHENTIC"]}
                                forcePositive
                              />
                              {selfieFaceCount != null ? (
                                <AiCheckPill
                                  label={t("selfieFacesLabel")}
                                  value={String(selfieFaceCount)}
                                  positiveValues={["1"]}
                                />
                              ) : null}
                            </div>

                            {viewing.aiError ? (
                              <p className="flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                                <FileWarning className="h-3.5 w-3.5 shrink-0" />
                                <span>{viewing.aiError}</span>
                              </p>
                            ) : null}

                            {Boolean(viewing.aiSummary || viewing.aiSelfieSummary) && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
                                onClick={() => setSummaryOpen(true)}
                              >
                                <Terminal className="h-3.5 w-3.5" />
                                {t("viewRawLogs")}
                              </Button>
                            )}
                          </>
                        ) : (
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Activity className="h-3.5 w-3.5" />
                            {t("noAiData")}
                          </p>
                        )}
                      </div>

                      {/* Existing Review Notes (if already reviewed or has AI notes) */}
                      {viewing.reviewNotes && viewing.status !== "PENDING" ? (
                        <div className="space-y-1.5 rounded-xl border bg-muted/30 p-3.5">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {t("reviewNotesHeading")}
                          </p>
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">
                            {viewing.reviewNotes}
                          </p>
                        </div>
                      ) : null}

                      {/* Admin Decision Form (when PENDING) */}
                      {viewing.status === "PENDING" && (canApprove || canReject) && (
                        <div className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {t("decisionHeading")}
                          </p>

                          <div className="space-y-1.5">
                            <span className="text-[11px] text-muted-foreground">
                              {t("quickReasonsLabel")}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {quickReasons.map((reason) => (
                                <button
                                  key={reason}
                                  type="button"
                                  onClick={() => appendQuickReason(reason)}
                                  className="rounded-full border bg-muted/50 px-2.5 py-1 text-[11px] text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
                                >
                                  + {reason}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label htmlFor="review-notes" className="text-xs">
                              {t("reviewNotesLabel")}
                            </Label>
                            <Textarea
                              id="review-notes"
                              value={reviewNotes}
                              onChange={(e) => setReviewNotes(e.target.value)}
                              placeholder={t("reviewNotesPlaceholder")}
                              rows={3}
                            />
                          </div>

                          <DialogFooter className="gap-2 sm:justify-end">
                            {canReject && (
                              <Button
                                variant="destructive"
                                disabled={acting !== null}
                                onClick={() => handleAction(viewing, "reject")}
                              >
                                <FileX className="mr-1.5 h-4 w-4" />
                                {acting === "reject"
                                  ? t("rejectingAction")
                                  : t("rejectAction")}
                              </Button>
                            )}
                            {canApprove && (
                              <Button
                                className="bg-[#4fae2e] text-white hover:bg-[#439626]"
                                disabled={acting !== null}
                                onClick={() => handleAction(viewing, "approve")}
                              >
                                <FileCheck className="mr-1.5 h-4 w-4" />
                                {acting === "approve"
                                  ? t("approvingAction")
                                  : t("approveAction")}
                              </Button>
                            )}
                          </DialogFooter>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
        </DialogContent>
      </Dialog>

      {/* Full-size Image Zoom Dialog */}
      <Dialog
        open={Boolean(
          zoomSide &&
            viewing &&
            can("GET", `/api/admin/identity-verifications/${viewing.id}/file`),
        )}
        onOpenChange={(open) => !open && setZoomSide(null)}
      >
        <DialogContent className="w-[95vw] max-w-4xl sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="pr-8">
              {zoomSide === "back"
                ? t("backLabel")
                : zoomSide === "selfie"
                  ? t("selfieLabel")
                  : t("frontLabel")}
            </DialogTitle>
          </DialogHeader>
          {viewing && zoomSide ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={
                zoomSide === "back"
                  ? viewing.backFileUrl!
                  : zoomSide === "selfie"
                    ? (pickString(asRecord(viewing.aiSelfieSummary), "fileUrl") ??
                      viewing.fileUrl)
                    : viewing.fileUrl
              }
              alt={
                zoomSide === "back"
                  ? t("backAlt")
                  : zoomSide === "selfie"
                    ? t("selfieAlt")
                    : t("frontAlt")
              }
              className="max-h-[75vh] w-full rounded-md object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Side-by-side Face Comparison Dialog */}
      <Dialog
        open={Boolean(
          compareOpen &&
            viewing &&
            can("GET", `/api/admin/identity-verifications/${viewing.id}/file`),
        )}
        onOpenChange={setCompareOpen}
      >
        <DialogContent className="w-[95vw] max-w-5xl sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8">
              <ScanFace className="h-5 w-5 text-sky-500" />
              {t("compareFacesTitle")}
            </DialogTitle>
          </DialogHeader>
          {viewing
            ? (() => {
                const compareSelfieSummary = asRecord(viewing.aiSelfieSummary);
                const compareFaceMatch = asRecord(
                  compareSelfieSummary?.face_match,
                );
                const idFaceBox = parseFaceBox(compareFaceMatch?.id_face_box);
                const selfieFaceBox = parseFaceBox(
                  compareFaceMatch?.selfie_face_box,
                );
                const compareSelfieUrl =
                  pickString(compareSelfieSummary, "fileUrl") ?? viewing.fileUrl;

                return (
                  <div className="space-y-4">
                    {typeof viewing.aiScore === "number" ? (
                      <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-2.5 text-sm">
                        <span className="font-medium text-muted-foreground">
                          {t("aiScoreLabel")}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            viewing.aiScore >= 0.3
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-destructive"
                          }`}
                        >
                          {Math.round(viewing.aiScore * 100)}%
                        </span>
                      </div>
                    ) : null}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                        <p className="text-xs font-semibold text-muted-foreground">
                          {t("frontLabel")}
                        </p>
                        <CroppedFaceView
                          src={viewing.fileUrl}
                          alt={t("frontAlt")}
                          cropBox={idFaceBox}
                          fallback="id-portrait"
                        />
                      </div>
                      <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                        <p className="text-xs font-semibold text-muted-foreground">
                          {t("selfieLabel")}
                        </p>
                        <CroppedFaceView
                          src={compareSelfieUrl}
                          alt={t("selfieAlt")}
                          cropBox={selfieFaceBox}
                          fallback="selfie"
                        />
                      </div>
                    </div>
                  </div>
                );
              })()
            : null}
        </DialogContent>
      </Dialog>

      {/* Raw AI Logs Dialog */}
      <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
        <DialogContent className="max-h-[85vh] w-[95vw] max-w-4xl overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t("viewRawLogs")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {[
              { title: "AI summary", data: viewing?.aiSummary },
              { title: "Selfie summary", data: viewing?.aiSelfieSummary },
            ].map((section) => (
              <div key={section.title}>
                <p className="mb-2 text-sm font-semibold">{section.title}</p>
                <div className="overflow-auto rounded-md border">
                  <table className="w-full text-xs">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">
                          Field
                        </th>
                        <th className="px-3 py-2 text-left font-medium">
                          Value
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.data && typeof section.data === "object" ? (
                        Object.entries(
                          section.data as Record<string, unknown>,
                        ).map(([key, value]) => (
                          <tr key={key} className="border-t">
                            <td className="px-3 py-2 font-medium">{key}</td>
                            <td className="break-all px-3 py-2">
                              {typeof value === "object"
                                ? JSON.stringify(value)
                                : String(value ?? "")}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="px-3 py-2" colSpan={2}>
                            No data
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
