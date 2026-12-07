"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@repo/ui/components/shadcn/button";
import recommendationApiRequest, {
  type MatchingJobProgress,
} from "@/apiRequests/recommendation";

type MatchingProgressBarProps = {
  jobId: string | null;
  /** True while actively fetching the fresh list (also drives smooth % when no jobId). */
  isRefreshing?: boolean;
  /** Non-null when refresh failed or fell back to old cache. */
  refreshError?: string | null;
  /** Incremented ONLY when a refresh genuinely succeeds — prevents any fake green 100% on error/429. */
  completedToken?: number;
  /** Called once the backend job reaches READY so parent can fetch fresh data while keeping old data visible. */
  onJobReady?: () => void;
  /** Called with live percentage (0..100) so caller can mirror % on the Refresh button. */
  onProgressChange?: (percent: number | null) => void;
  onClose?: () => void;
};

const STEP_KEYS: Record<string, string> = {
  RECEIVED: "progressReceived",
  EXTRACTING: "progressExtracting",
  PARSING: "progressParsing",
  EMBEDDING: "progressEmbedding",
  FINALIZING: "progressFinalizing",
};

export function MatchingProgressBar({
  jobId,
  isRefreshing = false,
  refreshError = null,
  completedToken = 0,
  onJobReady,
  onProgressChange,
  onClose,
}: MatchingProgressBarProps) {
  const t = useTranslations("recommendation");
  const [progress, setProgress] = useState<MatchingJobProgress | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [simulatedPct, setSimulatedPct] = useState<number>(0);
  const [justFinished, setJustFinished] = useState(false);
  const [busy, setBusy] = useState(false);

  const onJobReadyRef = useRef(onJobReady);
  onJobReadyRef.current = onJobReady;
  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const tRef = useRef(t);
  tRef.current = t;
  const readyFiredRef = useRef<string | null>(null);
  const lastCompletedTokenRef = useRef<number>(completedToken);

  // Mode 1: Real-time SSE + fast polling when we have a backend jobId (UC-44.06)
  useEffect(() => {
    if (!jobId) {
      setProgress(null);
      setPollError(null);
      readyFiredRef.current = null;
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let source: EventSource | null = null;
    let consecutivePollErrors = 0;
    setJustFinished(false);
    setPollError(null);

    const handleUpdate = (data: MatchingJobProgress) => {
      if (cancelled) return;
      consecutivePollErrors = 0;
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
          consecutivePollErrors += 1;
          if (consecutivePollErrors >= 2 && !cancelled) {
            if (pollTimer) clearInterval(pollTimer);
            setPollError(tRef.current("progressConnectionLost"));
          }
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

  // Mode 2: Smooth progress indicator ONLY while actively refreshing (never auto-succeeds on stop!)
  useEffect(() => {
    if (!isRefreshing) {
      setSimulatedPct(0);
      return;
    }

    setJustFinished(false);
    setSimulatedPct(15);
    const timer = setInterval(() => {
      setSimulatedPct((prev) => {
        if (prev >= 92) return prev;
        const bump = prev < 50 ? 12 : prev < 80 ? 7 : 3;
        return Math.min(92, prev + bump);
      });
    }, 350);
    return () => clearInterval(timer);
  }, [isRefreshing]);

  // Show green 100% ONLY when parent explicitly increments completedToken (genuine success)
  useEffect(() => {
    if (completedToken > lastCompletedTokenRef.current) {
      lastCompletedTokenRef.current = completedToken;
      setJustFinished(true);
      const timer = setTimeout(() => {
        setJustFinished(false);
        onCloseRef.current?.();
      }, 2200);
      return () => clearTimeout(timer);
    }
  }, [completedToken]);

  // Immediately clear green banner if an error arrives
  useEffect(() => {
    if (refreshError || pollError) {
      setJustFinished(false);
    }
  }, [refreshError, pollError]);

  const effectiveError = pollError || (!isRefreshing ? refreshError : null);
  const isVisible = Boolean(
    jobId || isRefreshing || justFinished || effectiveError,
  );

  const status = effectiveError
    ? "FAILED"
    : jobId
      ? progress?.status === "READY" && isRefreshing
        ? "PROCESSING"
        : (progress?.status ?? "PENDING")
      : isRefreshing
        ? "PROCESSING"
        : "READY";

  const pct =
    status === "FAILED"
      ? 0
      : jobId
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

  const stepKey = STEP_KEYS[progress?.step ?? "RECEIVED"];
  const stepText =
    status === "READY"
      ? t("progressReady")
      : status === "FAILED"
        ? effectiveError || t("progressFailed")
        : status === "CANCELLED"
          ? t("progressCancelled")
          : jobId && progress?.status === "READY" && isRefreshing
            ? t("progressLoadingFresh")
            : jobId
              ? `${stepKey ? t(stepKey) : t("progressProcessing")}...`
              : pct < 45
                ? t("progressChecking")
                : pct < 80
                  ? t("progressRanking")
                  : t("progressLoadingFresh");

  const handleCancel = async () => {
    if (!jobId) return;
    setBusy(true);
    try {
      const res = await recommendationApiRequest.cancelJobProgress(jobId);
      setProgress(res.data);
    } catch {
      setPollError(t("progressCancelFailed"));
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    if (!jobId) return;
    setBusy(true);
    try {
      const res = await recommendationApiRequest.retryJobProgress(jobId);
      setPollError(null);
      setProgress(res.data);
    } catch {
      setPollError(t("progressRetryFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`mb-3 rounded-none border px-3.5 py-2.5 space-y-2 ${
        status === "FAILED"
          ? "border-amber-600/35 bg-amber-600/8 dark:border-amber-400/30 dark:bg-amber-400/10"
          : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/12 dark:bg-[#121416]"
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          {status === "READY" ? (
            <CheckCircle2 className="size-3.5 shrink-0 text-[#059669] dark:text-[#34d399]" />
          ) : status === "FAILED" ? (
            <AlertTriangle className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-[#0069d3] dark:text-[#388efa]" />
          )}
          <span className="truncate font-medium text-[#090a0c] dark:text-[#f0f2f5]">
            {stepText}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {status !== "FAILED" && (
            <span className="font-mono text-[11px] font-medium tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
              {Math.min(100, Math.max(0, Math.round(pct)))}%
            </span>
          )}
          {jobId && status === "PENDING" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={handleCancel}
              className="h-6 rounded-none px-2 font-mono text-[10.5px] uppercase tracking-[0.06em]"
            >
              {t("cancel")}
            </Button>
          )}
          {jobId && status === "FAILED" && !pollError && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={handleRetry}
              className="h-6 gap-1 rounded-none border-[#090a0c]/15 px-2 font-mono text-[10.5px] uppercase tracking-[0.06em] dark:border-white/15"
            >
              <RefreshCw className="size-3" />
              {t("retry")}
            </Button>
          )}
          {(status === "READY" || status === "FAILED" || status === "CANCELLED") &&
            onClose && (
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                aria-label={t("close")}
              >
                <X className="size-3.5" />
              </button>
            )}
        </div>
      </div>

      {status !== "FAILED" && (
        <div className="h-1.5 w-full overflow-hidden rounded-none border border-[#090a0c]/10 bg-[#ffffff] dark:border-white/10 dark:bg-[#090a0c]">
          <div
            className={`h-full transition-all duration-300 ease-out ${
              status === "READY"
                ? "bg-[#059669] dark:bg-[#34d399]"
                : "bg-[#0069d3] dark:bg-[#388efa]"
            }`}
            style={{ width: `${Math.min(100, Math.max(5, pct))}%` }}
          />
        </div>
      )}
    </div>
  );
}
