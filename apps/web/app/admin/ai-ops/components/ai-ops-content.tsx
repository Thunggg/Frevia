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
    } catch (err: unknown) {
      setAiOffline(true);
      setOfflineMessage(
        (err as { message?: string })?.message ||
          "Không thể kết nối tới dịch vụ AI Matching (port 8003). Vui lòng kiểm tra server AI.",
      );
    }
  }, []);

  const loadFlags = useCallback(async () => {
    try {
      const res = await recommendationApiRequest.adminGetFeatureFlags();
      setFlags(res.data.flags ?? []);
      setAiOffline(false);
      setOfflineMessage(null);
    } catch (err: unknown) {
      setAiOffline(true);
      setOfflineMessage(
        (err as { message?: string })?.message ||
          "Không thể kết nối tới dịch vụ AI Matching (port 8003). Vui lòng kiểm tra server AI.",
      );
    }
  }, []);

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
    } catch (err: unknown) {
      setAiOffline(true);
      setOfflineMessage(
        (err as { message?: string })?.message ||
          "Không thể kết nối tới dịch vụ AI Matching (port 8003). Vui lòng kiểm tra server AI.",
      );
    }
  }, []);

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
        message: `Đã đưa ${res.data.enqueued} tài liệu vào hàng đợi pgvector (tổng ${res.data.total}).`,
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
    try {
      await recommendationApiRequest.adminControlQueue(action);
      toastSuccess({ message: `Đã thực hiện lệnh hàng đợi: ${action}` });
      await loadQueue();
    } catch {
      toastError({ message: `Thao tác ${action} thất bại.` });
    }
  };

  const handleDebugScore = async () => {
    const jId = Number(debugJobId);
    const pId = Number(debugProfileId);
    if (!Number.isInteger(jId) || jId <= 0 || !Number.isInteger(pId) || pId <= 0) {
      toastError({ message: "Vui lòng nhập Job ID và Profile ID hợp lệ." });
      return;
    }
    try {
      const res = await recommendationApiRequest.adminDebugScore(jId, pId);
      setDebugResult(res.data);
    } catch {
      toastError({ message: "Không tính được điểm gỡ lỗi cho cặp Job/Profile này." });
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
        message: `${flag.display_name}: ${nextEnabled ? "ĐÃ BẬT" : "ĐÃ TẮT (Kill Switch)"}`,
      });
    } catch {
      toastError({ message: "Không thể cập nhật trạng thái Kill Switch." });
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
        message: `Đã xóa cache (${res.data.cleared.explanations} explanations, ${res.data.cleared.recommendations} recommendations).`,
      });
    } catch {
      toastError({ message: "Xóa cache AI thất bại." });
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
          <p className="text-muted-foreground mt-1">
            Quản trị Supabase pgvector (BAAI/bge-m3 1024d), hàng đợi AI, Kill Switch và giám sát vận hành.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void refreshActiveTab()}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </Button>
      </div>

      {aiOffline && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3 text-sm text-destructive">
          <AlertTriangle className="size-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Dịch vụ AI Matching đang ngoại tuyến (Offline)</p>
            <p className="text-xs opacity-90">
              {offlineMessage ||
                "Không thể kết nối tới server AI Matching (FREVIA_AI_MATCHING_URL / port 8003). Hãy khởi động uvicorn để sử dụng quản trị hàng đợi, Kill Switch và logs."}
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
          Queue & Bulk Re-index (UC-51.01)
        </Button>
        <Button
          variant={activeTab === "flags" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("flags")}
          className="gap-1.5"
        >
          <Power className="size-4" />
          Kill Switch & Cache (UC-51.02)
        </Button>
        <Button
          variant={activeTab === "logs" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("logs")}
          className="gap-1.5"
        >
          <Activity className="size-4" />
          Usage & Error Logs (UC-51.03)
        </Button>
      </div>

      {/* TAB 1: UC-51.01 Queue & Bulk Re-indexing */}
      {activeTab === "queue" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Vector pgvector (BGE-M3)</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {queue?.embeddings.total ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                CV: {queue?.embeddings.cv ?? 0} • Job: {queue?.embeddings.jd ?? 0}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Tiến độ hàng đợi</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {queue?.stats.completion_pct ?? 100}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Chờ: {queue?.stats.queue_depth.PENDING ?? 0} • Đang chạy:{" "}
                {queue?.stats.queue_depth.PROCESSING ?? 0}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Tốc độ & ETA</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {queue?.stats.jobs_per_min ?? 0} job/phút
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                ETA:{" "}
                {queue?.stats.eta_seconds != null
                  ? `${queue.stats.eta_seconds}s`
                  : "—"}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Trạng thái Worker</CardDescription>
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
                      ? "TẠM DỪNG"
                      : queue?.worker_alive
                        ? "ĐANG CHẠY"
                        : "OFFLINE"}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Lỗi: {queue?.stats.failed_total ?? 0} tác vụ
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Điều khiển Bulk Re-indexing & Hàng đợi</CardTitle>
              <CardDescription>
                Kích hoạt tạo lại vector hàng loạt vào Supabase pgvector và quản lý worker xử lý nền.
              </CardDescription>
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
                Re-index toàn bộ Job & CV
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
                    <Play className="size-4" /> Tiếp tục Worker
                  </>
                ) : (
                  <>
                    <Pause className="size-4" /> Tạm dừng Worker
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleQueueAction("retry-failed")}
                className="gap-1.5"
              >
                <RefreshCw className="size-4" /> Chạy lại tác vụ lỗi
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleQueueAction("cancel-pending")}
                className="gap-1.5 text-destructive"
              >
                <Trash2 className="size-4" /> Hủy tác vụ đang chờ
              </Button>
            </CardContent>
          </Card>

          {/* Debug Score Tool */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Cpu className="size-5" /> Kiểm tra nhanh điểm khớp (Debug Score)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  placeholder="Job ID"
                  value={debugJobId}
                  onChange={(e) => setDebugJobId(e.target.value)}
                  className="h-9 w-36 rounded-md border bg-background px-3 text-sm"
                />
                <input
                  type="number"
                  placeholder="Profile ID"
                  value={debugProfileId}
                  onChange={(e) => setDebugProfileId(e.target.value)}
                  className="h-9 w-36 rounded-md border bg-background px-3 text-sm"
                />
                <Button size="sm" onClick={() => void handleDebugScore()}>
                  Tính điểm Hybrid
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
              <CardTitle className="text-lg">Tác vụ hàng đợi gần nhất</CardTitle>
            </CardHeader>
            <CardContent>
              {!queue?.jobs?.length ? (
                <p className="text-sm text-muted-foreground">Chưa có tác vụ nào trong hàng đợi.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Tài liệu</th>
                        <th className="py-2 pr-3">Loại</th>
                        <th className="py-2 pr-3">Trạng thái</th>
                        <th className="py-2 pr-3">Tiến độ</th>
                        <th className="py-2 pr-3">Thời gian</th>
                        <th className="py-2">Lỗi gần nhất</th>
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

      {/* TAB 2: UC-51.02 Kill Switch & Cache */}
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
                      {flag.is_enabled ? "ĐANG BẬT" : "ĐÃ TẮT"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <input
                    type="text"
                    placeholder="Lý do bật/tắt (vd: Ollama timeout > 30s)"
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
                        ? `Cập nhật: ${new Date(flag.updated_at).toLocaleString()}`
                        : "Mặc định"}
                    </span>
                    <Button
                      size="sm"
                      variant={flag.is_enabled ? "destructive" : "default"}
                      disabled={togglingKey === flag.feature_key}
                      onClick={() => void handleToggleFlag(flag)}
                      className="gap-1.5"
                    >
                      <Power className="size-3.5" />
                      {flag.is_enabled ? "Tắt khẩn cấp" : "Bật lại"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Xóa Cache AI</CardTitle>
              <CardDescription>
                Xóa cache giải thích AI (`ai.match_explanations`) hoặc cache điểm gợi ý khi cập nhật prompt/model.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void handleClearCache("explanations")}
              >
                Xóa Cache Giải thích AI
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleClearCache("recommendations")}
              >
                Xóa Cache Điểm Gợi ý
              </Button>
              <Button
                variant="destructive"
                onClick={() => void handleClearCache("all")}
              >
                Xóa Toàn bộ Cache AI
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: UC-51.03 Usage & Error Logs */}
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
                {d === 1 ? "Hôm nay (24h)" : `${d} ngày`}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Tổng lượt gọi AI</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {usage?.total_calls ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center gap-2">
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                OK: {usage?.success_calls ?? 0} • Blocked: {usage?.blocked_calls ?? 0}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Token LLM tiêu thụ</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {(usage?.total_tokens ?? 0).toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Prompt: {(usage?.prompt_tokens ?? 0).toLocaleString()} • Completion:{" "}
                {(usage?.completion_tokens ?? 0).toLocaleString()}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Tỷ lệ Cache Hit</CardDescription>
                <CardTitle className="text-2xl tabular-nums text-emerald-600">
                  {usage?.cache_hit_rate ?? 0}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {usage?.cache_hits ?? 0} lượt trả từ cache
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Tỷ lệ lỗi & Latency</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {usage?.error_rate ?? 0}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Avg: {usage?.avg_latency_ms ?? 0}ms • P95: {usage?.p95_latency_ms ?? 0}ms
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Thống kê theo từng tính năng AI</CardTitle>
            </CardHeader>
            <CardContent>
              {!usage?.by_feature?.length ? (
                <p className="text-sm text-muted-foreground">Chưa có dữ liệu gọi AI trong khoảng thời gian này.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Feature</th>
                        <th className="py-2 pr-3">Lượt gọi</th>
                        <th className="py-2 pr-3">Thành công</th>
                        <th className="py-2 pr-3">Lỗi</th>
                        <th className="py-2 pr-3">Cache Hit</th>
                        <th className="py-2 pr-3">Tokens</th>
                        <th className="py-2">Avg Latency</th>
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
                <ShieldAlert className="size-5 text-destructive" /> Danh sách lỗi API / Worker gần nhất
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!errorLogs.length ? (
                <div className="flex items-center gap-2 text-sm text-emerald-600">
                  <CheckCircle2 className="size-4" /> Không ghi nhận lỗi AI nào gần đây.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Thời gian</th>
                        <th className="py-2 pr-3">Feature</th>
                        <th className="py-2 pr-3">Trạng thái</th>
                        <th className="py-2 pr-3">Mã lỗi</th>
                        <th className="py-2 pr-3">Chi tiết (đã ẩn PII)</th>
                        <th className="py-2">Entity</th>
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
