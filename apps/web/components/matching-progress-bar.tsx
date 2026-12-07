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
  /** True while running preflight health/kill-switch check (POST /refresh); hides bar until server accepts job. */
  isSubmitting?: boolean;
  /** True while actively fetching the fresh list (also drives fallback progress when no jobId exists). */
  isRefreshing?: boolean;
  /** Non-null when refresh failed or fell back to old cache. */
  refreshError?: string | null;
  /** Incremented ONLY when a refresh genuinely succeeds — prevents any fake green 100% on error/429. */
  completedToken?: number;
  /** Called once the backend job reaches READY so parent can fetch fresh data while keeping old data visible. */
  onJobReady?: () => void;
  /** Called when connection to AI/backend drops mid-refresh so parent can show error & re-enable Refresh. */
  onPollError?: (message: string) => void;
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
  isSubmitting = false,
  isRefreshing = false,
  refreshError = null,
  completedToken = 0,
  onJobReady,
  onPollError,
  onProgressChange,
  onClose,
}: MatchingProgressBarProps) {
  const t = useTranslations("recommendation");
  const [progress, setProgress] = useState<MatchingJobProgress | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [simulatedPct, setSimulatedPct] = useState<number>(0);
  const [awaitingReload, setAwaitingReload] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [streamAttempt, setStreamAttempt] = useState(0);

  const onJobReadyRef = useRef(onJobReady);
  onJobReadyRef.current = onJobReady;
  const onPollErrorRef = useRef(onPollError);
  onPollErrorRef.current = onPollError;
  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const readyFiredRef = useRef<string | null>(null);
  const lastCompletedTokenRef = useRef<number>(completedToken);

  // Reset completion/error flags when starting a new refresh submission
  useEffect(() => {
    if (isSubmitting) {
      setJustFinished(false);
      setAwaitingReload(false);
      setPollError(null);
      setProgress(null);
    }
  }, [isSubmitting]);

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
      setProgress((prev) => {
        if (!prev) return data;
        const isTerminal =
          data.status === "READY" ||
          data.status === "FAILED" ||
          data.status === "CANCELLED";
        if (isTerminal) return data;
        // Never allow stale/out-of-order SSE or poll packets to regress the percentage
        if ((data.progress ?? 0) < (prev.progress ?? 0)) {
          return prev;
        }
        return data;
      });
      if (data.status === "READY") {
        source?.close();
        if (pollTimer) clearInterval(pollTimer);
        if (readyFiredRef.current !== jobId) {
          readyFiredRef.current = jobId;
          if (onJobReadyRef.current) {
            // Keep progress cleanly at 95% while parent fetches GET /recommendations/...?fresh=true
            setAwaitingReload(true);
            onJobReadyRef.current();
          }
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
            const msg = t("progressConnectionLost");
            setPollError(msg);
            onPollErrorRef.current?.(msg);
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
  }, [jobId, streamAttempt]);

  // Mode 2: Fallback progress ONLY when refreshing directly without a backend jobId (e.g. 403/404 fallback)
  useEffect(() => {
    if (!isRefreshing || isSubmitting || jobId || awaitingReload) {
      setSimulatedPct(0);
      return;
    }

    setJustFinished(false);
    setSimulatedPct(15);
    const timer = setInterval(() => {
      setSimulatedPct((prev) => {
        if (prev >= 90) return prev;
        const bump = prev < 50 ? 12 : prev < 75 ? 7 : 3;
        return Math.min(90, prev + bump);
      });
    }, 350);
    return () => clearInterval(timer);
  }, [isRefreshing, isSubmitting, jobId, awaitingReload]);

  // Show green 100% ONLY when parent explicitly increments completedToken (genuine success)
  useEffect(() => {
    if (completedToken > lastCompletedTokenRef.current) {
      lastCompletedTokenRef.current = completedToken;
      setAwaitingReload(false);
      setJustFinished(true);
      const timer = setTimeout(() => {
        setJustFinished(false);
        onCloseRef.current?.();
      }, 2200);
      return () => clearTimeout(timer);
    }
  }, [completedToken]);

  // Immediately clear green/reloading state if an error arrives
  useEffect(() => {
    if (refreshError || pollError) {
      setAwaitingReload(false);
      setJustFinished(false);
    }
  }, [refreshError, pollError]);

  const effectiveError = pollError || (!isRefreshing && !isSubmitting ? refreshError : null);
  const justCompleted =
    !effectiveError && (justFinished || completedToken > lastCompletedTokenRef.current);
  // Do NOT show the progress bar during preflight (isSubmitting) — wait until server passes
  // health & admin kill-switch checks and returns a real jobId (or fails into effectiveError).
  const isVisible = Boolean(
    jobId || awaitingReload || isRefreshing || justCompleted || effectiveError,
  );

  const isReloadingAfterReady =
    !justCompleted &&
    (awaitingReload ||
      (Boolean(jobId) &&
        progress?.status === "READY" &&
        (isRefreshing || Boolean(onJobReady))));

  const status = effectiveError
    ? "FAILED"
    : justCompleted
      ? "READY"
      : isReloadingAfterReady
        ? "PROCESSING"
        : jobId
          ? (progress?.status ?? "PENDING")
          : isRefreshing
            ? "PROCESSING"
            : "READY";

  const pct =
    status === "FAILED"
      ? 0
      : justCompleted
        ? 100
        : isReloadingAfterReady
          ? 95
          : jobId
            ? (progress?.progress ?? 5)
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
          : isReloadingAfterReady
            ? t("progressLoadingFresh")
            : jobId || isSubmitting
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
      readyFiredRef.current = null;
      setAwaitingReload(false);
      setPollError(null);
      setProgress(res.data);
      setStreamAttempt((n) => n + 1);
    } catch {
      setPollError(t("progressRetryFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`mb-3 rounded-lg border px-3.5 py-2.5 space-y-2 ${
        status === "FAILED"
          ? "border-amber-500/30 bg-amber-500/5"
          : "border-border bg-card"
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {status === "READY" ? (
            <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
          ) : status === "FAILED" ? (
            <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : status === "CANCELLED" ? (
            <X className="size-3.5 text-muted-foreground shrink-0" />
          ) : (
            <Loader2 className="size-3.5 animate-spin text-foreground shrink-0" />
          )}
          <span className="font-medium text-foreground truncate">{stepText}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status !== "FAILED" && (
            <span className="tabular-nums font-medium text-muted-foreground">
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
              className="h-6 px-2 text-xs"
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
              className="h-6 px-2 text-xs gap-1"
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
                className="text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={t("close")}
              >
                <X className="size-3.5" />
              </button>
            )}
        </div>
      </div>

      {status !== "FAILED" && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full transition-all duration-300 ease-out ${
              status === "READY" ? "bg-emerald-600" : "bg-foreground/80"
            }`}
            style={{ width: `${Math.min(100, Math.max(5, pct))}%` }}
          />
        </div>
      )}
    </div>
  );
}
