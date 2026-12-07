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
  created_at?: number;
  updated_at?: number;
  finished_at?: number | null;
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

  // Admin AI Management (UC-51.02)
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
};

export default recommendationApiRequest;
