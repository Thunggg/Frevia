"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import recommendationApiRequest, {
  type MatchingJobProgress,
} from "@/apiRequests/recommendation";

type MatchingProgressBarProps = {
  jobId: string | null;
  onComplete?: () => void;
  onClose?: () => void;
};

const STEP_LABELS: Record<string, string> = {
  RECEIVED: "Đã nhận yêu cầu",
  EXTRACTING: "Đang chuẩn hóa dữ liệu",
  PARSING: "Đang phân tích cấu trúc",
  EMBEDDING: "Đang tạo vector BGE-M3 & xếp hạng",
  FINALIZING: "Đang hoàn tất kết quả",
};

export function MatchingProgressBar({
  jobId,
  onComplete,
  onClose,
}: MatchingProgressBarProps) {
  const [progress, setProgress] = useState<MatchingJobProgress | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!jobId) {
      setProgress(null);
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let source: EventSource | null = null;

    const handleUpdate = (data: MatchingJobProgress) => {
      if (cancelled) return;
      setProgress(data);
      if (data.status === "READY") {
        source?.close();
        if (pollTimer) clearInterval(pollTimer);
        onComplete?.();
      } else if (data.status === "FAILED" || data.status === "CANCELLED") {
        source?.close();
        if (pollTimer) clearInterval(pollTimer);
      }
    };

    const startPolling = () => {
      if (pollTimer) return;
      const poll = async () => {
        try {
          const res = await recommendationApiRequest.getJobProgress(jobId);
          handleUpdate(res.data);
        } catch {
          // ignore transient poll error
        }
      };
      void poll();
      pollTimer = setInterval(poll, 1000);
    };

    try {
      source = new EventSource(
        `/api/recommendations/progress/${encodeURIComponent(jobId)}/stream`,
      );
      source.addEventListener("progress", (ev) => {
        try {
          handleUpdate(JSON.parse((ev as MessageEvent).data));
        } catch {
          // ignore parse error
        }
      });
      source.addEventListener("done", (ev) => {
        try {
          handleUpdate(JSON.parse((ev as MessageEvent).data));
        } catch {
          // ignore
        }
      });
      source.onerror = () => {
        source?.close();
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      cancelled = true;
      source?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [jobId, onComplete]);

  if (!jobId) return null;

  const pct = progress?.progress ?? 10;
  const status = progress?.status ?? "PENDING";
  const stepText =
    status === "READY"
      ? "Đã cập nhật danh sách gợi ý!"
      : status === "FAILED"
        ? progress?.last_error || "Cập nhật gợi ý thất bại."
        : status === "CANCELLED"
          ? "Đã hủy tác vụ làm mới."
          : STEP_LABELS[progress?.step ?? "RECEIVED"] || "Đang xử lý...";

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await recommendationApiRequest.cancelJobProgress(jobId);
      setProgress(res.data);
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    setBusy(true);
    try {
      const res = await recommendationApiRequest.retryJobProgress(jobId);
      setProgress(res.data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3 rounded-xl border border-border bg-card p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {status === "READY" ? (
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          ) : status === "FAILED" ? (
            <AlertTriangle className="size-4 text-destructive shrink-0" />
          ) : (
            <Loader2 className="size-4 animate-spin text-primary shrink-0" />
          )}
          <span className="font-medium text-foreground truncate">{stepText}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="tabular-nums font-semibold text-muted-foreground">
            {pct}%
          </span>
          {status === "PENDING" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={handleCancel}
              className="h-6 px-2 text-xs"
            >
              Hủy
            </Button>
          )}
          {status === "FAILED" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={handleRetry}
              className="h-6 px-2 text-xs gap-1"
            >
              <RefreshCw className="size-3" />
              Thử lại
            </Button>
          )}
          {(status === "READY" || status === "FAILED" || status === "CANCELLED") &&
            onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Đóng"
              >
                <X className="size-3.5" />
              </button>
            )}
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full transition-all duration-300 ${
            status === "FAILED"
              ? "bg-destructive"
              : status === "READY"
                ? "bg-emerald-600"
                : "bg-primary"
          }`}
          style={{ width: `${Math.min(100, Math.max(5, pct))}%` }}
        />
      </div>
    </div>
  );
}
