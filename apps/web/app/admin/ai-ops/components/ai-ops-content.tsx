"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  recommendationApiRequest,
  type AiErrorLogItem,
  type AiFeatureFlagItem,
  type AiQueueOverview,
  type AiUsageSummary,
} from "@/apiRequests/recommendation";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/shadcn/card";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Loader2,
  Pause,
  Play,
  Power,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";

type AdminTab = "queue" | "flags" | "logs";

export function AiOpsContent() {
  const t = useTranslations("adminAiOps");
  const { can } = useActionPermission();

  const canReindex = can("POST", "/api/recommendations/reindex");
  const canProcessOutbox = can("POST", "/api/recommendations/outbox/process");

  const [activeTab, setActiveTab] = useState<AdminTab>("queue");
  const [loading, setLoading] = useState(false);
  const [aiOffline, setAiOffline] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null);

  // UC-51.01 Queue & Bulk Re-index
  const [queue, setQueue] = useState<AiQueueOverview | null>(null);
  const [isReindexing, setIsReindexing] = useState(false);
  const [debugJobId, setDebugJobId] = useState("");
  const [debugProfileId, setDebugProfileId] = useState("");
  const [debugResult, setDebugResult] = useState<Record<string, unknown> | null>(
    null,
  );

  // UC-51.02 Feature Flags & Cache
  const [flags, setFlags] = useState<AiFeatureFlagItem[]>([]);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  // UC-51.03 Usage & Error Logs
  const [windowDays, setWindowDays] = useState<number>(1);
  const [usage, setUsage] = useState<AiUsageSummary | null>(null);
  const [errorLogs, setErrorLogs] = useState<AiErrorLogItem[]>([]);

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

  const loadLogs = useCallback(async (days: number) => {
    try {
      const [summaryRes, errorsRes] = await Promise.all([
        recommendationApiRequest.adminGetUsageSummary(days),
        recommendationApiRequest.adminGetErrorLogs(50),
      ]);
      setUsage(summaryRes.data);
      setErrorLogs(errorsRes.data.logs ?? []);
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
      else if (activeTab === "flags") await loadFlags();
      else await loadLogs(windowDays);
    } finally {
      setLoading(false);
    }
  }, [activeTab, loadQueue, loadFlags, loadLogs, windowDays]);

  useEffect(() => {
    void refreshActiveTab();
  }, [refreshActiveTab]);

  // Auto-refresh queue every 5s while on Queue tab
  useEffect(() => {
    if (activeTab !== "queue") return;
    const timer = setInterval(() => {
      void loadQueue();
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, loadQueue]);

  if (!canReindex && !canProcessOutbox) {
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

  const handleBulkReindex = async () => {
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
    } catch {
      toastError({ message: t("reindexFailed") });
    } finally {
      setIsReindexing(false);
    }
  };

  const handleQueueAction = async (
    action: "pause" | "resume" | "retry-failed" | "cancel-pending",
  ) => {
    const actionLabelMap = {
      pause: t("actionPause"),
      resume: t("actionResume"),
      "retry-failed": t("actionRetryFailed"),
      "cancel-pending": t("actionCancelPending"),
    } as const;
    try {
      await recommendationApiRequest.adminControlQueue(action);
      toastSuccess({
        message: t("queueActionSuccess", { action: actionLabelMap[action] }),
      });
      await loadQueue();
    } catch {
      toastError({
        message: t("queueActionFailed", { action: actionLabelMap[action] }),
      });
    }
  };

  const handleDebugScore = async () => {
    const jId = Number(debugJobId);
    const pId = Number(debugProfileId);
    if (!Number.isInteger(jId) || jId <= 0 || !Number.isInteger(pId) || pId <= 0) {
      toastError({ message: t("invalidIdsError") });
      return;
    }
    try {
      const res = await recommendationApiRequest.adminDebugScore(jId, pId);
      setDebugResult(res.data);
    } catch {
      toastError({ message: t("scoreCheckFailed") });
    }
  };

  const handleToggleFlag = async (flag: AiFeatureFlagItem) => {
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
    } catch {
      toastError({ message: t("flagToggleFailed") });
    } finally {
      setTogglingKey(null);
    }
  };

  const handleClearCache = async (
    scope: "all" | "explanations" | "recommendations",
  ) => {
    try {
      const res = await recommendationApiRequest.adminClearCache(scope);
      toastSuccess({
        message: t("clearCacheSuccess", {
          explanations: res.data.cleared.explanations,
          recommendations: res.data.cleared.recommendations,
        }),
      });
    } catch {
      toastError({ message: t("clearCacheFailed") });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="size-6 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
          </div>
          <p className="text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void refreshActiveTab()}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          {t("refresh")}
        </Button>
      </div>

      {aiOffline && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3 text-sm text-destructive">
          <AlertTriangle className="size-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">{t("offlineTitle")}</p>
            <p className="text-xs opacity-90">
              {offlineMessage || t("offlineDesc")}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3">
        <Button
          variant={activeTab === "queue" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("queue")}
          className="gap-1.5"
        >
          <Database className="size-4" />
          {t("tabQueue")}
        </Button>
        <Button
          variant={activeTab === "flags" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("flags")}
          className="gap-1.5"
        >
          <Power className="size-4" />
          {t("tabFlags")}
        </Button>
        <Button
          variant={activeTab === "logs" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("logs")}
          className="gap-1.5"
        >
          <Activity className="size-4" />
          {t("tabLogs")}
        </Button>
      </div>

      {/* TAB 1: Indexing & Queue */}
      {activeTab === "queue" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("indexedDocsLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {queue?.embeddings.total ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("indexedDocsBreakdown", {
                  cv: queue?.embeddings.cv ?? 0,
                  jd: queue?.embeddings.jd ?? 0,
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("queueProgressLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {queue?.stats.completion_pct ?? 100}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("queueProgressBreakdown", {
                  pending: queue?.stats.queue_depth.PENDING ?? 0,
                  processing: queue?.stats.queue_depth.PROCESSING ?? 0,
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("throughputLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {t("jobsPerMin", { count: queue?.stats.jobs_per_min ?? 0 })}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("etaLabel", {
                  eta:
                    queue?.stats.eta_seconds != null
                      ? `${queue.stats.eta_seconds}s`
                      : "—",
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("workerStatusLabel")}</CardDescription>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Badge
                    variant={
                      queue?.worker_paused
                        ? "secondary"
                        : queue?.worker_alive
                          ? "default"
                          : "destructive"
                    }
                  >
                    {queue?.worker_paused
                      ? t("workerPaused")
                      : queue?.worker_alive
                        ? t("workerRunning")
                        : t("workerOffline")}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("failedTasksCount", { count: queue?.stats.failed_total ?? 0 })}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("bulkControlTitle")}</CardTitle>
              <CardDescription>{t("bulkControlDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button
                onClick={() => void handleBulkReindex()}
                disabled={isReindexing}
                className="gap-1.5"
              >
                {isReindexing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Database className="size-4" />
                )}
                {t("bulkReindexBtn")}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  void handleQueueAction(queue?.worker_paused ? "resume" : "pause")
                }
                className="gap-1.5"
              >
                {queue?.worker_paused ? (
                  <>
                    <Play className="size-4" /> {t("resumeWorker")}
                  </>
                ) : (
                  <>
                    <Pause className="size-4" /> {t("pauseWorker")}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleQueueAction("retry-failed")}
                className="gap-1.5"
              >
                <RefreshCw className="size-4" /> {t("retryFailedBtn")}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleQueueAction("cancel-pending")}
                className="gap-1.5 text-destructive"
              >
                <Trash2 className="size-4" /> {t("cancelPendingBtn")}
              </Button>
            </CardContent>
          </Card>

          {/* Match Score Inspector */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Cpu className="size-5" /> {t("scoreCheckTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  placeholder={t("jobIdPlaceholder")}
                  value={debugJobId}
                  onChange={(e) => setDebugJobId(e.target.value)}
                  className="h-9 w-36 rounded-md border bg-background px-3 text-sm"
                />
                <input
                  type="number"
                  placeholder={t("profileIdPlaceholder")}
                  value={debugProfileId}
                  onChange={(e) => setDebugProfileId(e.target.value)}
                  className="h-9 w-36 rounded-md border bg-background px-3 text-sm"
                />
                <Button size="sm" onClick={() => void handleDebugScore()}>
                  {t("calculateScoreBtn")}
                </Button>
              </div>
              {debugResult && (
                <pre className="rounded-lg bg-muted p-3 text-xs overflow-x-auto">
                  {JSON.stringify(debugResult, null, 2)}
                </pre>
              )}
            </CardContent>
          </Card>

          {/* Recent Jobs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("recentJobsTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              {!queue?.jobs?.length ? (
                <p className="text-sm text-muted-foreground">{t("noQueueJobs")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">{t("colDocument")}</th>
                        <th className="py-2 pr-3">{t("colType")}</th>
                        <th className="py-2 pr-3">{t("colStatus")}</th>
                        <th className="py-2 pr-3">{t("colProgress")}</th>
                        <th className="py-2 pr-3">{t("colDuration")}</th>
                        <th className="py-2">{t("colLastError")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {queue.jobs.slice(0, 20).map((job) => (
                        <tr key={job.id} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-mono">{job.document_id} (v{job.version})</td>
                          <td className="py-2 pr-3">{job.job_type ?? "index_doc"}</td>
                          <td className="py-2 pr-3">
                            <Badge variant={job.status === "FAILED" ? "destructive" : "outline"}>
                              {job.status}
                            </Badge>
                          </td>
                          <td className="py-2 pr-3 tabular-nums">
                            {job.progress}% ({job.step})
                          </td>
                          <td className="py-2 pr-3 tabular-nums">
                            {job.duration_ms != null ? `${job.duration_ms}ms` : "—"}
                          </td>
                          <td className="py-2 text-destructive max-w-xs truncate">
                            {job.last_error ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: Feature Controls & Cache */}
      {activeTab === "flags" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {flags.map((flag) => (
              <Card key={flag.feature_key}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{flag.display_name}</CardTitle>
                      <CardDescription className="font-mono text-xs">
                        {flag.feature_key}
                      </CardDescription>
                    </div>
                    <Badge variant={flag.is_enabled ? "default" : "destructive"}>
                      {flag.is_enabled ? t("flagEnabled") : t("flagDisabled")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <input
                    type="text"
                    placeholder={t("flagReasonPlaceholder")}
                    value={reasonDrafts[flag.feature_key] ?? flag.reason ?? ""}
                    onChange={(e) =>
                      setReasonDrafts((prev) => ({
                        ...prev,
                        [flag.feature_key]: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-md border bg-background px-3 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      {flag.updated_at
                        ? t("flagUpdatedAt", {
                            time: new Date(flag.updated_at).toLocaleString(),
                          })
                        : t("flagDefault")}
                    </span>
                    <Button
                      size="sm"
                      variant={flag.is_enabled ? "destructive" : "default"}
                      disabled={togglingKey === flag.feature_key}
                      onClick={() => void handleToggleFlag(flag)}
                      className="gap-1.5"
                    >
                      <Power className="size-3.5" />
                      {flag.is_enabled ? t("flagDisableBtn") : t("flagEnableBtn")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("cacheTitle")}</CardTitle>
              <CardDescription>{t("cacheDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void handleClearCache("explanations")}
              >
                {t("clearExplanationsBtn")}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleClearCache("recommendations")}
              >
                {t("clearRecommendationsBtn")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => void handleClearCache("all")}
              >
                {t("clearAllCacheBtn")}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: Usage & Error Logs */}
      {activeTab === "logs" && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            {[1, 7, 30].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={windowDays === d ? "default" : "outline"}
                onClick={() => setWindowDays(d)}
              >
                {d === 1 ? t("windowToday") : t("windowDays", { days: d })}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("totalCallsLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {usage?.total_calls ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center gap-2">
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                {t("callsBreakdown", {
                  success: usage?.success_calls ?? 0,
                  blocked: usage?.blocked_calls ?? 0,
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("tokensUsedLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {(usage?.total_tokens ?? 0).toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("tokensBreakdown", {
                  prompt: (usage?.prompt_tokens ?? 0).toLocaleString(),
                  completion: (usage?.completion_tokens ?? 0).toLocaleString(),
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("cacheHitRateLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums text-emerald-600">
                  {usage?.cache_hit_rate ?? 0}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("cacheHitsCount", { count: usage?.cache_hits ?? 0 })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t("errorLatencyLabel")}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {usage?.error_rate ?? 0}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {t("latencyBreakdown", {
                  avg: usage?.avg_latency_ms ?? 0,
                  p95: usage?.p95_latency_ms ?? 0,
                })}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("usageByFeatureTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              {!usage?.by_feature?.length ? (
                <p className="text-sm text-muted-foreground">{t("noUsageData")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">{t("colFeature")}</th>
                        <th className="py-2 pr-3">{t("colCalls")}</th>
                        <th className="py-2 pr-3">{t("colSuccess")}</th>
                        <th className="py-2 pr-3">{t("colErrors")}</th>
                        <th className="py-2 pr-3">{t("colCacheHits")}</th>
                        <th className="py-2 pr-3">{t("colTokens")}</th>
                        <th className="py-2">{t("colAvgLatency")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usage.by_feature.map((f) => (
                        <tr key={f.feature_key} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-mono">{f.feature_key}</td>
                          <td className="py-2 pr-3 tabular-nums">{f.calls}</td>
                          <td className="py-2 pr-3 tabular-nums">{f.success_calls}</td>
                          <td className="py-2 pr-3 tabular-nums text-destructive">{f.error_calls}</td>
                          <td className="py-2 pr-3 tabular-nums">{f.cache_hits}</td>
                          <td className="py-2 pr-3 tabular-nums">{f.total_tokens.toLocaleString()}</td>
                          <td className="py-2 tabular-nums">{f.avg_latency_ms}ms</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ShieldAlert className="size-5 text-destructive" /> {t("recentErrorsTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!errorLogs.length ? (
                <div className="flex items-center gap-2 text-sm text-emerald-600">
                  <CheckCircle2 className="size-4" /> {t("noRecentErrors")}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">{t("colTime")}</th>
                        <th className="py-2 pr-3">{t("colFeature")}</th>
                        <th className="py-2 pr-3">{t("colStatus")}</th>
                        <th className="py-2 pr-3">{t("colErrorCode")}</th>
                        <th className="py-2 pr-3">{t("colErrorDetails")}</th>
                        <th className="py-2">{t("colEntity")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {errorLogs.map((log) => (
                        <tr key={log.id} className="border-b last:border-0">
                          <td className="py-2 pr-3 whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString()}
                          </td>
                          <td className="py-2 pr-3 font-mono">{log.feature_key}</td>
                          <td className="py-2 pr-3">
                            <Badge variant="destructive">{log.status}</Badge>
                          </td>
                          <td className="py-2 pr-3 font-mono">{log.error_code ?? "—"}</td>
                          <td className="py-2 pr-3 max-w-md truncate">
                            {log.error_message ?? "—"}
                          </td>
                          <td className="py-2 font-mono">{log.entity_ref ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
