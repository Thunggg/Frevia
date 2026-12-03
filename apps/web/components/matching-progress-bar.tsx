"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import recommendationApiRequest, {
  type MatchingJobProgress,
} from "@/apiRequests/recommendation";

type MatchingProgressBarProps = {
  jobId: string | null;
  /** True while actively fetching the fresh list (also drives smooth % fallback when no jobId). */
  isRefreshing?: boolean;
  /** Called once the backend job reaches READY so parent can fetch fresh data while keeping old data visible. */
  onJobReady?: () => void;
  /** Called with live percentage (0..100) so caller can mirror % on the Refresh button. */
  onProgressChange?: (percent: number | null) => void;
  onClose?: () => void;
};

const STEP_LABELS: Record<string, string> = {
  RECEIVED: "Đã nhận yêu cầu làm mới",
  EXTRACTING: "Đang chuẩn hóa dữ liệu hồ sơ & công việc",
  PARSING: "Đang phân tích cấu trúc dữ liệu",
  EMBEDDING: "Đang tạo vector BGE-M3 & tính điểm tương thích",
  FINALIZING: "Đang hoàn tất xếp hạng mới",
};

export function MatchingProgressBar({
  jobId,
  isRefreshing = false,
  onJobReady,
  onProgressChange,
  onClose,
}: MatchingProgressBarProps) {
  const [progress, setProgress] = useState<MatchingJobProgress | null>(null);
  const [simulatedPct, setSimulatedPct] = useState<number>(0);
  const [justFinished, setJustFinished] = useState(false);
  const [busy, setBusy] = useState(false);

  const onJobReadyRef = useRef(onJobReady);
  onJobReadyRef.current = onJobReady;
  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;
  const readyFiredRef = useRef<string | null>(null);

  // Mode 1: Real-time SSE + fast polling when we have a backend jobId (UC-44.06)
  useEffect(() => {
    if (!jobId) {
      setProgress(null);
      readyFiredRef.current = null;
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let source: EventSource | null = null;
    setJustFinished(false);

    const handleUpdate = (data: MatchingJobProgress) => {
      if (cancelled) return;
      setProgress(data);
      if (data.status === "READY") {
        source?.close();
        if (pollTimer) clearInterval(pollTimer);
        if (readyFiredRef.current !== jobId) {
          readyFiredRef.current = jobId;
          onJobReadyRef.current?.();
        }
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
      pollTimer = setInterval(poll, 500);
    };

    try {
      source = new EventSource(
        `/api/backend/recommendations/progress/${encodeURIComponent(jobId)}/stream`,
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
  }, [jobId]);

  // Mode 2: Smooth progress indicator while fetching fresh list (fallback or post-job fetch)
  useEffect(() => {
    if (!isRefreshing) {
      if (simulatedPct > 0) {
        setSimulatedPct(100);
        setJustFinished(true);
        const timer = setTimeout(() => {
          setSimulatedPct(0);
          setJustFinished(false);
          onClose?.();
        }, 2200);
        return () => clearTimeout(timer);
      }
      return;
    }

    setJustFinished(false);
    setSimulatedPct((prev) => (prev < 15 ? 15 : prev));
    const timer = setInterval(() => {
      setSimulatedPct((prev) => {
        if (prev >= 92) return prev;
        const bump = prev < 50 ? 12 : prev < 80 ? 7 : 3;
        return Math.min(92, prev + bump);
      });
    }, 350);
    return () => clearInterval(timer);
  }, [isRefreshing]);

  // Compute unified display state
  const isVisible = Boolean(jobId || isRefreshing || justFinished);
  const status = jobId
    ? progress?.status === "READY" && isRefreshing
      ? "PROCESSING"
      : (progress?.status ?? "PENDING")
    : isRefreshing
      ? "PROCESSING"
      : "READY";

  const pct = jobId
    ? progress?.status === "READY" && isRefreshing
      ? 95
      : (progress?.progress ?? 10)
    : isRefreshing
      ? Math.max(15, simulatedPct)
      : 100;

  useEffect(() => {
    if (!isVisible) {
      onProgressChangeRef.current?.(null);
    } else if (status === "PENDING" || status === "PROCESSING") {
      onProgressChangeRef.current?.(pct);
    } else {
      onProgressChangeRef.current?.(null);
    }
  }, [isVisible, status, pct]);

  if (!isVisible) return null;

  const stepText =
    status === "READY"
      ? "Đã cập nhật danh sách gợi ý mới!"
      : status === "FAILED"
        ? progress?.last_error || "Cập nhật gợi ý thất bại."
        : status === "CANCELLED"
          ? "Đã hủy tác vụ làm mới."
          : jobId && progress?.status === "READY" && isRefreshing
            ? "Đang tải danh sách gợi ý mới (vẫn giữ dữ liệu cũ)..."
            : jobId
              ? `${STEP_LABELS[progress?.step ?? "RECEIVED"] || "Đang xử lý"} (vẫn giữ dữ liệu cũ)...`
              : pct < 45
                ? "Đang quét vector tương thích BGE-M3 (vẫn giữ dữ liệu cũ)..."
                : pct < 80
                  ? "Đang xếp hạng lại theo kỹ năng & dự án..."
                  : "Đang tải kết quả gợi ý mới...";

  const handleCancel = async () => {
    if (!jobId) return;
    setBusy(true);
    try {
      const res = await recommendationApiRequest.cancelJobProgress(jobId);
      setProgress(res.data);
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    if (!jobId) return;
    setBusy(true);
    try {
      const res = await recommendationApiRequest.retryJobProgress(jobId);
      setProgress(res.data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3 rounded-xl border border-primary/25 bg-card p-3 shadow-xs space-y-2">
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
          <span className="tabular-nums font-bold text-primary">
            {Math.min(100, Math.max(0, Math.round(pct)))}%
          </span>
          {jobId && status === "PENDING" && (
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
          {jobId && status === "FAILED" && (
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
                className="text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Đóng"
              >
                <X className="size-3.5" />
              </button>
            )}
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full transition-all duration-300 ease-out ${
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
