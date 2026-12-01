"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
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
  const [zoomSide, setZoomSide] = useState<"front" | "back" | null>(null);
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

  const handleAction = async (document: DocumentItem, action: "approve" | "reject") => {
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

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-16">{tCommon("id")}</TableHead>
              <TableHead>{tCommon("name")}</TableHead>
              <TableHead>{t("colDocumentType")}</TableHead>
              <TableHead>{tCommon("status")}</TableHead>
              <TableHead>{t("colSubmitted")}</TableHead>
              <TableHead className="w-24 text-right">{tCommon("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center py-12 text-muted-foreground"
                >
                  {t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              documents.map((document) => {
                const config = statusConfig[document.status];
                const StatusIcon = config?.icon ?? Clock;
                return (
                  <TableRow key={document.id} className="group">
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {document.id}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage
                            src={
                              document.user.profile?.avatarUrl ?? undefined
                            }
                          />
                          <AvatarFallback className="text-[10px]">
                            <User className="h-3 w-3" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <span className="text-sm text-foreground">
                            {document.user.profile?.displayName ??
                              `User #${document.user.id}`}
                          </span>
                          <span className="text-xs text-muted-foreground block truncate">
                            {document.user.email}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {documentTypeLabel(document.documentType)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`${config?.color} border`}
                      >
                        <StatusIcon className="h-3 w-3 mr-1" />
                        {statusLabel(document.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {formatDate(document.createdAt, locale)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end">
                        {can(
                          "GET",
                          `/api/admin/identity-verifications/${document.id}`,
                        ) ? (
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
                          <span className="text-muted-foreground text-xs">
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

      <Dialog
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8">
              <ShieldCheck className="h-4 w-4 text-[#4fae2e]" />
              {t("dialogTitle", { id: viewing?.id ?? "" })}
            </DialogTitle>
          </DialogHeader>
          {viewing && (() => {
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

            return (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage
                        src={viewing.user.profile?.avatarUrl ?? undefined}
                      />
                      <AvatarFallback>
                        <User className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">
                        {viewing.user.profile?.displayName ??
                          `User #${viewing.user.id}`}
                      </p>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Mail className="h-3 w-3" />
                        {viewing.user.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-border bg-muted">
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

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  {t("submittedAt", {
                    date: formatDateTime(viewing.createdAt, locale),
                  })}
                </div>

                {canViewFile ? (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                      {t("documentHeading")}
                    </p>
                    <div
                      className={`grid gap-3 ${viewing.backFileUrl ? "grid-cols-2" : "grid-cols-1"}`}
                    >
                      <figure className="space-y-1.5">
                        <figcaption className="text-xs font-medium text-muted-foreground">
                          {t("frontLabel")}
                        </figcaption>
                        <button
                          type="button"
                          className="block w-full overflow-hidden rounded-lg border bg-muted/40 transition hover:border-[#4fae2e]/60"
                          onClick={() => setZoomSide("front")}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={viewing.fileUrl}
                            alt={t("frontAlt")}
                            className="max-h-[260px] w-full object-contain"
                          />
                        </button>
                      </figure>
                      {viewing.backFileUrl ? (
                        <figure className="space-y-1.5">
                          <figcaption className="text-xs font-medium text-muted-foreground">
                            {t("backLabel")}
                          </figcaption>
                          <button
                            type="button"
                            className="block w-full overflow-hidden rounded-lg border bg-muted/40 transition hover:border-[#4fae2e]/60"
                            onClick={() => setZoomSide("back")}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={viewing.backFileUrl}
                              alt={t("backAlt")}
                              className="max-h-[260px] w-full object-contain"
                            />
                          </button>
                        </figure>
                      ) : (
                        <figure className="space-y-1.5">
                          <figcaption className="text-xs font-medium text-muted-foreground">
                            {t("backLabel")}
                          </figcaption>
                          <div className="flex h-full min-h-[120px] items-center justify-center rounded-lg border border-dashed bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                            {t("backMissing")}
                          </div>
                        </figure>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {t("zoomHint")}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed bg-muted/20 p-6 text-center space-y-1.5">
                    <ShieldCheck className="h-6 w-6 text-muted-foreground mx-auto" />
                    <p className="text-xs font-medium text-foreground">
                      {t("noFilePermissionTitle")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("noFilePermissionDesc")}
                    </p>
                  </div>
                )}

                {viewing.reviewNotes && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                      {t("reviewNotesHeading")}
                    </p>
                    <div className="rounded-lg bg-muted/50 p-4">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {viewing.reviewNotes}
                      </p>
                    </div>
                  </div>
                )}

                {Boolean(viewing.aiStatus || viewing.aiScore != null || viewing.aiError || viewing.aiSummary || viewing.aiSelfieSummary) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                      AI logs
                    </p>
                    <div className="rounded-lg bg-muted/50 p-4 text-xs space-y-2">
                      {viewing.aiStatus ? <p><strong>AI status:</strong> <span className="ml-1 rounded-md border px-2 py-0.5 text-xs">{viewing.aiStatus}</span></p> : null}
                      {viewing.aiScore != null ? <p><strong>Face match score:</strong> <span className={viewing.aiScore < 0.3 ? "text-destructive font-semibold" : "text-foreground"}>{viewing.aiScore}</span></p> : null}
                      {viewing.identityNumber ? <p><strong>OCR ID number:</strong> {viewing.identityNumber}</p> : null}
                      {viewing.aiError ? <p><strong>AI error:</strong> <span className="text-destructive">{viewing.aiError}</span></p> : null}
                      {viewing.aiSummary ? (
                        <details>
                          <summary className="cursor-pointer">AI summary</summary>
                          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">
                            {JSON.stringify(viewing.aiSummary, null, 2)}
                          </pre>
                        </details>
                      ) : null}
                      {viewing.aiSelfieSummary ? (
                        <details>
                          <summary className="cursor-pointer">Selfie summary</summary>
                          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">
                            {JSON.stringify(viewing.aiSelfieSummary, null, 2)}
                          </pre>
                        </details>
                      ) : null}
                    </div>
                  </div>
                )}

                {Boolean(viewing.aiSummary || viewing.aiSelfieSummary) && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setSummaryOpen(true)}>
                    View full AI logs
                  </Button>
                )}

                <Separator />

                {viewing.status === "PENDING" && (canApprove || canReject) && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="review-notes">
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
                    <DialogFooter>
                      {canReject && (
                        <Button
                          variant="destructive"
                          disabled={acting === "reject"}
                          onClick={() => handleAction(viewing, "reject")}
                        >
                          <FileX className="h-4 w-4 mr-1.5" />
                          {acting === "reject"
                            ? t("rejectingAction")
                            : t("rejectAction")}
                        </Button>
                      )}
                      {canApprove && (
                        <Button
                          disabled={acting === "approve"}
                          onClick={() => handleAction(viewing, "approve")}
                        >
                          <FileCheck className="h-4 w-4 mr-1.5" />
                          {acting === "approve"
                            ? t("approvingAction")
                            : t("approveAction")}
                        </Button>
                      )}
                    </DialogFooter>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(zoomSide && viewing && can("GET", `/api/admin/identity-verifications/${viewing.id}/file`))}
        onOpenChange={(open) => !open && setZoomSide(null)}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="pr-8">
              {zoomSide === "back" ? t("backLabel") : t("frontLabel")}
            </DialogTitle>
          </DialogHeader>
          {viewing && zoomSide ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={zoomSide === "back" ? viewing.backFileUrl! : viewing.fileUrl}
              alt={
                zoomSide === "back"
                  ? t("backAlt")
                  : t("frontAlt")
              }
              className="max-h-[70vh] w-full rounded-md object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Full AI logs</DialogTitle>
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
                        <th className="px-3 py-2 text-left font-medium">Field</th>
                        <th className="px-3 py-2 text-left font-medium">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.data && typeof section.data === "object"
                        ? Object.entries(section.data as Record<string, unknown>).map(([key, value]) => (
                            <tr key={key} className="border-t">
                              <td className="px-3 py-2 font-medium">{key}</td>
                              <td className="px-3 py-2 break-all">
                                {typeof value === "object" ? JSON.stringify(value) : String(value ?? "")}
                              </td>
                            </tr>
                          ))
                        : (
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
