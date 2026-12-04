import { http } from "@/lib/http";
import type {
  RecommendationExplanationType,
  RecommendedJobResponseType,
  RecommendedFreelancerResponseType,
  RecommendationReindexResponseType,
  RecommendationOutboxProcessResponseType,
} from "@shared/types";

export type RefreshJobResponse = {
  jobId: string;
  status: string;
  documentId: string;
  version: number;
  cooldownSeconds: number;
};

export type MatchingJobProgress = {
  job_id: string;
  status: "PENDING" | "PROCESSING" | "READY" | "FAILED" | "CANCELLED";
  step: string;
  progress: number;
  attempt_count: number;
  max_attempts: number;
  last_error: string | null;
  warnings: string[];
  document_type: "cv" | "jd";
  document_id: string;
  version: number;
  duration_ms: number | null;
};

export type AiFeatureFlagItem = {
  feature_key: string;
  display_name: string;
  is_enabled: boolean;
  reason: string | null;
  updated_by: number | null;
  updated_at: string | null;
};

export type AiUsageSummary = {
  window_days: number;
  total_calls: number;
  success_calls: number;
  error_calls: number;
  blocked_calls: number;
  cache_hits: number;
  cache_hit_rate: number;
  error_rate: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  by_feature: Array<{
    feature_key: string;
    calls: number;
    success_calls: number;
    error_calls: number;
    cache_hits: number;
    total_tokens: number;
    avg_latency_ms: number;
  }>;
};

export type AiErrorLogItem = {
  id: number;
  feature_key: string;
  source: string;
  model_name: string | null;
  status: string;
  latency_ms: number;
  error_code: string | null;
  error_message: string | null;
  user_id: number | null;
  entity_ref: string | null;
  created_at: string;
};

export type AiQueueOverview = {
  worker_alive: boolean;
  worker_paused: boolean;
  embeddings: { cv: number; jd: number; total: number };
  stats: {
    counts: Record<string, number>;
    queue_depth: { PENDING: number; PROCESSING: number };
    failed_total: number;
    completion_pct?: number;
    jobs_per_min?: number;
    eta_seconds?: number | null;
  };
  jobs: Array<{
    id: string;
    job_type?: string;
    document_type: string;
    document_id: string;
    version: number;
    status: string;
    step: string;
    progress: number;
    attempt_count: number;
    last_error: string | null;
    duration_ms: number | null;
    updated_at: number;
  }>;
};

export type ExplanationWithMeta = RecommendationExplanationType & {
  cacheHit?: boolean;
  actionableTip?: string | null;
  matchedSkills?: string[];
  missingSkills?: string[];
};

export const recommendationApiRequest = {
  getRecommendedJobs: (limit: number = 5, fresh: boolean = false) =>
    http.get<RecommendedJobResponseType>(
      `/recommendations/jobs?limit=${limit}${fresh ? "&fresh=true" : ""}`,
    ),

  getRecommendedFreelancers: (
    jobId: number,
    limit: number = 10,
    fresh: boolean = false,
  ) =>
    http.get<RecommendedFreelancerResponseType>(
      `/recommendations/freelancers?jobId=${jobId}&limit=${limit}${fresh ? "&fresh=true" : ""}`,
    ),

  getExplanation: (recommendationId: number) =>
    http.get<ExplanationWithMeta>(
      `/recommendations/${recommendationId}/explanation`,
    ),

  refreshJobs: () =>
    http.post<RefreshJobResponse>("/recommendations/jobs/refresh", {}),

  refreshFreelancers: (jobId: number) =>
    http.post<RefreshJobResponse>("/recommendations/freelancers/refresh", {
      jobId,
    }),

  getJobProgress: (jobId: string) =>
    http.get<MatchingJobProgress>(`/recommendations/progress/${jobId}`),

  cancelJobProgress: (jobId: string) =>
    http.post<MatchingJobProgress>(`/recommendations/progress/${jobId}/cancel`, {}),

  retryJobProgress: (jobId: string) =>
    http.post<MatchingJobProgress>(`/recommendations/progress/${jobId}/retry`, {}),

  dismiss: (targetType: "cv" | "jd", targetId: number, reason?: string) =>
    http.post<{ dismissed: boolean }>("/recommendations/dismiss", {
      targetType,
      targetId,
      ...(reason ? { reason } : {}),
    }),

  reindex: () =>
    http.post<RecommendationReindexResponseType>("/recommendations/reindex", {}),

  processOutbox: () =>
    http.post<RecommendationOutboxProcessResponseType>(
      "/recommendations/outbox/process",
      {},
    ),

  // Admin AI Management (UC-51.01, UC-51.02, UC-51.03)
  adminBulkReindex: () =>
    http.post<{ enqueued: number; deduplicated: number; total: number }>(
      "/admin/ai/reindex",
      {},
    ),

  adminGetQueue: (status?: string, limit = 50) =>
    http.get<AiQueueOverview>(
      `/admin/ai/queue?limit=${limit}${status ? `&status=${encodeURIComponent(status)}` : ""}`,
    ),

  adminControlQueue: (
    action: "pause" | "resume" | "retry-failed" | "cancel-pending",
  ) => http.post<Record<string, unknown>>(`/admin/ai/queue/${action}`, {}),

  adminDebugScore: (
    jobId: number,
    profileId: number,
    direction: "cv2jd" | "jd2cv" = "cv2jd",
  ) =>
    http.post<Record<string, unknown>>("/admin/ai/debug-score", {
      jobId,
      profileId,
      direction,
    }),

  adminGetFeatureFlags: () =>
    http.get<{ flags: AiFeatureFlagItem[] }>("/admin/ai/feature-flags"),

  adminUpdateFeatureFlag: (
    featureKey: string,
    isEnabled: boolean,
    reason?: string,
  ) =>
    http.patch<{ flag: AiFeatureFlagItem }>(
      `/admin/ai/feature-flags/${encodeURIComponent(featureKey)}`,
      { isEnabled, ...(reason !== undefined ? { reason } : {}) },
    ),

  adminClearCache: (scope: "all" | "explanations" | "recommendations" = "all") =>
    http.post<{ cleared: { explanations: number; recommendations: number } }>(
      "/admin/ai/cache/clear",
      { scope },
    ),

  adminGetUsageSummary: (days = 1) =>
    http.get<AiUsageSummary>(`/admin/ai/usage-summary?days=${days}`),

  adminGetErrorLogs: (limit = 50, featureKey?: string) =>
    http.get<{ logs: AiErrorLogItem[] }>(
      `/admin/ai/error-logs?limit=${limit}${featureKey ? `&featureKey=${encodeURIComponent(featureKey)}` : ""}`,
    ),
};

export default recommendationApiRequest;
