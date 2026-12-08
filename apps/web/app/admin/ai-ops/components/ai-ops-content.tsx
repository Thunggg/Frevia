"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  recommendationApiRequest,
  type AiFeatureFlagItem,
  type AiQueueOverview,
} from "@/apiRequests/recommendation";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/shadcn/table";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  AlertTriangle,
  Database,
  Loader2,
  Pause,
  Play,
  Power,
  RefreshCw,
  Trash2,
} from "lucide-react";

type AdminTab = "queue" | "flags";

export function AiOpsContent() {
  const t = useTranslations("adminAiOps");
  const { can } = useActionPermission();

  const canReindex =
    can("POST", "/api/admin/ai/reindex") ||
    can("POST", "/api/recommendations/reindex");
  const canProcessOutbox = can("POST", "/api/recommendations/outbox/process");

  const [activeTab, setActiveTab] = useState<AdminTab>("queue");
  const [loading, setLoading] = useState(false);
  const [aiOffline, setAiOffline] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null);

  // UC-51.01 Queue & Bulk Re-index
  const [queue, setQueue] = useState<AiQueueOverview | null>(null);
  const [isReindexing, setIsReindexing] = useState(false);
  const [pendingQueueActions, setPendingQueueActions] = useState<
    Record<string, boolean>
  >({});

  // UC-51.02 Feature Flags & Cache
  const [flags, setFlags] = useState<AiFeatureFlagItem[]>([]);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [clearingCacheScopes, setClearingCacheScopes] = useState<
    Record<string, boolean>
  >({});

  // Anti-spam cooldown locks per action key
  const [cooldowns, setCooldowns] = useState<Record<string, boolean>>({});
  const cooldownTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {},
  );
  const inFlightRef = useRef<Set<string>>(new Set());

  const startCooldown = useCallback((key: string, ms: number) => {
    const existing = cooldownTimersRef.current[key];
    if (existing) clearTimeout(existing);
    setCooldowns((prev) => ({ ...prev, [key]: true }));
    cooldownTimersRef.current[key] = setTimeout(() => {
      delete cooldownTimersRef.current[key];
      setCooldowns((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, ms);
  }, []);

  useEffect(() => {
    const timers = cooldownTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const loadQueue = useCallback(async () => {
    try {
      const res = await recommendationApiRequest.adminGetQueue();
      setQueue(res.data);
      setAiOffline(false);
      setOfflineMessage(null);
    } catch {
      setAiOffline(true);
      setOfflineMessage(t("offlineDesc"));
    }
  }, [t]);

  const loadFlags = useCallback(async () => {
    try {
      const res = await recommendationApiRequest.adminGetFeatureFlags();
      setFlags(res.data.flags ?? []);
      setAiOffline(false);
      setOfflineMessage(null);
    } catch {
      setAiOffline(true);
      setOfflineMessage(t("offlineDesc"));
    }
  }, [t]);

  const refreshActiveTab = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "queue") await loadQueue();
      else await loadFlags();
    } finally {
      setLoading(false);
    }
  }, [activeTab, loadQueue, loadFlags]);

  const hasAiOpsAccess = canReindex || canProcessOutbox;

  useEffect(() => {
    if (!hasAiOpsAccess) return;
    void refreshActiveTab();
  }, [hasAiOpsAccess, refreshActiveTab]);

  // Auto-refresh queue every 5s while on Queue tab
  useEffect(() => {
    if (!hasAiOpsAccess || activeTab !== "queue") return;
    const timer = setInterval(() => {
      void loadQueue();
    }, 5000);
    return () => clearInterval(timer);
  }, [hasAiOpsAccess, activeTab, loadQueue]);

  if (!hasAiOpsAccess) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          {t("accessDenied")}
        </div>
      </div>
    );
  }

  const hasActiveBulkReindex = (queue?.active_bulk_reindex ?? 0) > 0;

  const handleBulkReindex = async () => {
    if (
      hasActiveBulkReindex ||
      inFlightRef.current.has("reindex") ||
      cooldowns["reindex"]
    ) {
      return;
    }
    inFlightRef.current.add("reindex");
    setIsReindexing(true);
    try {
      const res = await recommendationApiRequest.adminBulkReindex();
      toastSuccess({
        message: t("bulkReindexSuccess", {
          enqueued: res.data.enqueued,
          total: res.data.total,
        }),
      });
      await loadQueue();
      startCooldown("reindex", 10_000);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      toastError({
        message:
          status === 409 ? t("bulkReindexAlreadyRunning") : t("reindexFailed"),
      });
      await loadQueue();
      startCooldown("reindex", 3_000);
    } finally {
      inFlightRef.current.delete("reindex");
      setIsReindexing(false);
    }
  };

  const handleQueueAction = async (
    action: "pause" | "resume" | "retry-failed" | "cancel-pending",
  ) => {
    const lockKey = action === "pause" || action === "resume" ? "worker" : action;
    if (inFlightRef.current.has(lockKey) || cooldowns[lockKey]) {
      return;
    }
    const actionLabelMap = {
      pause: t("actionPause"),
      resume: t("actionResume"),
      "retry-failed": t("actionRetryFailed"),
      "cancel-pending": t("actionCancelPending"),
    } as const;
    inFlightRef.current.add(lockKey);
    setPendingQueueActions((prev) => ({ ...prev, [lockKey]: true }));
    try {
      const res = await recommendationApiRequest.adminControlQueue(action);
      const data = res.data ?? {};
      if ((action === "pause" || action === "resume") && data.changed === false) {
        // BR-10: Idempotent no-op when already in target state
      } else if (action === "retry-failed" && Number(data.retried ?? 0) === 0) {
        toastSuccess({ message: t("noFailedToRetry") });
      } else if (
        action === "cancel-pending" &&
        Number(data.cancelled ?? 0) === 0
      ) {
        toastSuccess({ message: t("noPendingToCancel") });
      } else {
        toastSuccess({
          message: t("queueActionSuccess", { action: actionLabelMap[action] }),
        });
      }
      await loadQueue();
      startCooldown(lockKey, 2_500);
    } catch {
      toastError({
        message: t("queueActionFailed", { action: actionLabelMap[action] }),
      });
      startCooldown(lockKey, 2_500);
    } finally {
      inFlightRef.current.delete(lockKey);
      setPendingQueueActions((prev) => ({ ...prev, [lockKey]: false }));
    }
  };

  const handleToggleFlag = async (flag: AiFeatureFlagItem) => {
    const lockKey = `flag:${flag.feature_key}`;
    if (inFlightRef.current.has(lockKey) || cooldowns[lockKey]) {
      return;
    }
    inFlightRef.current.add(lockKey);
    setTogglingKey(flag.feature_key);
    try {
      const nextEnabled = !flag.is_enabled;
      const reason = reasonDrafts[flag.feature_key] ?? flag.reason ?? undefined;
      const res = await recommendationApiRequest.adminUpdateFeatureFlag(
        flag.feature_key,
        nextEnabled,
        reason,
      );
      setFlags((prev) =>
        prev.map((item) =>
          item.feature_key === flag.feature_key ? res.data.flag : item,
        ),
      );
      toastSuccess({
        message: t("flagToggleSuccess", {
          name: flag.display_name,
          state: nextEnabled ? t("flagEnabled") : t("flagDisabled"),
        }),
      });
      startCooldown(lockKey, 2_500);
    } catch {
      toastError({ message: t("flagToggleFailed") });
      startCooldown(lockKey, 2_500);
    } finally {
      inFlightRef.current.delete(lockKey);
      setTogglingKey(null);
    }
  };

  const handleClearCache = async (
    scope: "all" | "explanations" | "recommendations",
  ) => {
    const lockKey = `cache:${scope}`;
    if (inFlightRef.current.has(lockKey) || cooldowns[lockKey]) {
      return;
    }
    inFlightRef.current.add(lockKey);
    setClearingCacheScopes((prev) => ({ ...prev, [scope]: true }));
    try {
      const res = await recommendationApiRequest.adminClearCache(scope);
      toastSuccess({
        message: t("clearCacheSuccess", {
          explanations: res.data.cleared.explanations,
          recommendations: res.data.cleared.recommendations,
        }),
      });
      startCooldown(lockKey, 3_000);
    } catch {
      toastError({ message: t("clearCacheFailed") });
      startCooldown(lockKey, 2_500);
    } finally {
      inFlightRef.current.delete(lockKey);
      setClearingCacheScopes((prev) => ({ ...prev, [scope]: false }));
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void refreshActiveTab()}
          className="h-8 gap-1.5 text-xs self-start sm:self-auto"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("refresh")}
        </Button>
      </div>

      {/* Offline notice */}
      {aiOffline && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 flex items-start gap-3 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-medium text-xs sm:text-sm">{t("offlineTitle")}</p>
            <p className="text-xs text-destructive/80">
              {offlineMessage || t("offlineDesc")}
            </p>
          </div>
        </div>
      )}

      {/* Minimalist Underline Tabs */}
      <div className="flex items-center gap-6 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("queue")}
          className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === "queue"
              ? "border-foreground text-foreground font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Database className="size-3.5" />
          {t("tabQueue")}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("flags")}
          className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === "flags"
              ? "border-foreground text-foreground font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Power className="size-3.5" />
          {t("tabFlags")}
        </button>
      </div>

      {/* TAB 1: Indexing & Queue */}
      {activeTab === "queue" && (
        <div className="space-y-5">
          {/* Flat KPI strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-border bg-card p-4 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("indexedDocsLabel")}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {queue?.embeddings.total ?? 0}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("indexedDocsBreakdown", {
                  cv: queue?.embeddings.cv ?? 0,
                  jd: queue?.embeddings.jd ?? 0,
                })}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("queueProgressLabel")}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {queue?.stats.completion_pct ?? 100}%
              </p>
              <p className="text-xs text-muted-foreground">
                {t("queueProgressBreakdown", {
                  pending: queue?.stats.queue_depth.PENDING ?? 0,
                  processing: queue?.stats.queue_depth.PROCESSING ?? 0,
                })}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("throughputLabel")}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {t("jobsPerMin", { count: queue?.stats.jobs_per_min ?? 0 })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("etaLabel", {
                  eta:
                    queue?.stats.eta_seconds != null
                      ? `${queue.stats.eta_seconds}s`
                      : "—",
                })}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("workerStatusLabel")}
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <span
                  className={`size-2 rounded-full ${
                    queue?.worker_paused
                      ? "bg-amber-500"
                      : queue?.worker_alive
                        ? "bg-emerald-500"
                        : "bg-destructive"
                  }`}
                />
                <span className="text-base font-semibold text-foreground">
                  {queue?.worker_paused
                    ? t("workerPaused")
                    : queue?.worker_alive
                      ? t("workerRunning")
                      : t("workerOffline")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("failedTasksCount", { count: queue?.stats.failed_total ?? 0 })}
              </p>
            </div>
          </div>

          {/* Queue Controls */}
          <div className="rounded-lg border border-border bg-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-foreground">
                {t("bulkControlTitle")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("bulkControlDesc")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => void handleBulkReindex()}
                disabled={
                  aiOffline ||
                  hasActiveBulkReindex ||
                  isReindexing ||
                  Boolean(cooldowns["reindex"])
                }
                className="h-8 text-xs gap-1.5"
              >
                {isReindexing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Database className="size-3.5" />
                )}
                {t("bulkReindexBtn")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  aiOffline ||
                  Boolean(pendingQueueActions["worker"]) ||
                  Boolean(cooldowns["worker"])
                }
                onClick={() =>
                  void handleQueueAction(queue?.worker_paused ? "resume" : "pause")
                }
                className="h-8 text-xs gap-1.5"
              >
                {pendingQueueActions["worker"] ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : queue?.worker_paused ? (
                  <Play className="size-3.5" />
                ) : (
                  <Pause className="size-3.5" />
                )}
                {queue?.worker_paused ? t("resumeWorker") : t("pauseWorker")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  aiOffline ||
                  Boolean(pendingQueueActions["retry-failed"]) ||
                  Boolean(cooldowns["retry-failed"]) ||
                  (queue?.stats.failed_total ?? 0) === 0
                }
                onClick={() => void handleQueueAction("retry-failed")}
                className="h-8 text-xs gap-1.5"
              >
                {pendingQueueActions["retry-failed"] ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="size-3.5" />
                )}
                {t("retryFailedBtn")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={
                  aiOffline ||
                  Boolean(pendingQueueActions["cancel-pending"]) ||
                  Boolean(cooldowns["cancel-pending"]) ||
                  (queue?.stats.queue_depth.PENDING ?? 0) === 0
                }
                onClick={() => void handleQueueAction("cancel-pending")}
                className="h-8 text-xs gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                {pendingQueueActions["cancel-pending"] ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="size-3.5" />
                )}
                {t("cancelPendingBtn")}
              </Button>
            </div>
          </div>

          {/* Recent Jobs Table */}
          <div className="rounded-lg border border-border bg-card">
            <div className="px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-semibold text-foreground">
                {t("recentJobsTitle")}
              </h2>
            </div>

            {!queue?.jobs?.length ? (
              <div className="px-5 py-10 text-center text-xs text-muted-foreground">
                {t("noQueueJobs")}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-xs">{t("colDocument")}</TableHead>
                    <TableHead className="text-xs">{t("colType")}</TableHead>
                    <TableHead className="text-xs">{t("colStatus")}</TableHead>
                    <TableHead className="text-xs">{t("colProgress")}</TableHead>
                    <TableHead className="text-xs">{t("colDuration")}</TableHead>
                    <TableHead className="text-xs">{t("colLastError")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queue.jobs.slice(0, 20).map((job) => (
                    <TableRow key={job.id}>
                      <TableCell className="font-mono text-xs text-foreground">
                        {job.document_id} (v{job.version})
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {job.job_type ?? "index_doc"}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            job.status === "FAILED"
                              ? "border-destructive/30 bg-destructive/10 text-destructive"
                              : job.status === "READY"
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-border bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          {job.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {job.progress}% ({job.step})
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {job.duration_ms != null ? `${job.duration_ms}ms` : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-destructive max-w-xs truncate">
                        {job.last_error ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Feature Controls & Cache */}
      {activeTab === "flags" && (
        <div className="space-y-5">
          {/* Feature Flags List */}
          <div className="rounded-lg border border-border bg-card divide-y divide-border">
            {flags.map((flag) => (
              <div
                key={flag.feature_key}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`size-2 rounded-full shrink-0 ${
                        flag.is_enabled ? "bg-emerald-500" : "bg-destructive"
                      }`}
                    />
                    <span className="text-sm font-semibold text-foreground">
                      {flag.display_name}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {flag.is_enabled ? t("flagEnabled") : t("flagDisabled")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {flag.updated_at
                      ? t("flagUpdatedAt", {
                          time: new Date(flag.updated_at).toLocaleString(),
                        })
                      : t("flagDefault")}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[440px]">
                  <Input
                    type="text"
                    placeholder={t("flagReasonPlaceholder")}
                    value={reasonDrafts[flag.feature_key] ?? flag.reason ?? ""}
                    onChange={(e) =>
                      setReasonDrafts((prev) => ({
                        ...prev,
                        [flag.feature_key]: e.target.value,
                      }))
                    }
                    className="h-8 text-xs flex-1"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      aiOffline ||
                      togglingKey === flag.feature_key ||
                      Boolean(cooldowns[`flag:${flag.feature_key}`])
                    }
                    onClick={() => void handleToggleFlag(flag)}
                    className={`h-8 text-xs gap-1.5 shrink-0 ${
                      flag.is_enabled
                        ? "text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                        : "text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
                    }`}
                  >
                    {togglingKey === flag.feature_key ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Power className="size-3.5" />
                    )}
                    {flag.is_enabled ? t("flagDisableBtn") : t("flagEnableBtn")}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Cache Controls */}
          <div className="rounded-lg border border-border bg-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-foreground">
                {t("cacheTitle")}
              </h2>
              <p className="text-xs text-muted-foreground">{t("cacheDesc")}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={
                  aiOffline ||
                  Boolean(clearingCacheScopes["explanations"]) ||
                  Boolean(cooldowns["cache:explanations"])
                }
                onClick={() => void handleClearCache("explanations")}
                className="h-8 text-xs gap-1.5"
              >
                {clearingCacheScopes["explanations"] && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                {t("clearExplanationsBtn")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  aiOffline ||
                  Boolean(clearingCacheScopes["recommendations"]) ||
                  Boolean(cooldowns["cache:recommendations"])
                }
                onClick={() => void handleClearCache("recommendations")}
                className="h-8 text-xs gap-1.5"
              >
                {clearingCacheScopes["recommendations"] && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                {t("clearRecommendationsBtn")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  aiOffline ||
                  Boolean(clearingCacheScopes["all"]) ||
                  Boolean(cooldowns["cache:all"])
                }
                onClick={() => void handleClearCache("all")}
                className="h-8 text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
              >
                {clearingCacheScopes["all"] && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                {t("clearAllCacheBtn")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
