import { Injectable, Logger } from '@nestjs/common';
import { envConfig } from '../config/validate-env';

import { aiInternalAuthHeaders } from './ai-internal-auth';

const AI_SERVICE_URL = (
  process.env.FREVIA_AI_MATCHING_URL ??
  process.env.FREVIA_AI_URL ??
  envConfig.FREVIA_AI_MATCHING_URL ??
  envConfig.FREVIA_AI_URL ??
  'http://127.0.0.1:8003'
).replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = Math.max(
  envConfig.AI_SERVICE_TIMEOUT_MS ?? 60000,
  180000,
);

export type AiVector = number[];

export type AiRecommendComponents = {
  semantic: number;
  skills: number;
  experience: number;
  budget: number;
  preferences: number;
  keyword: number | null;
};

export type AiRecommendItem = {
  id: string;
  score: number;
  components: AiRecommendComponents;
  section_components: Record<string, number>;
};

export type AiExplainClaim = {
  statement: string;
  verdict: 'hit' | 'missing' | 'unknown';
  evidence: string | null;
  source: 'job' | 'cv' | null;
  confidence: number | null;
};

export type AiExplanation = {
  ready: boolean;
  summary: string | null;
  actionableTip?: string | null;
  matchedSkills?: string[];
  missingSkills?: string[];
  claims: AiExplainClaim[];
  fallbackReason: string | null;
  model: string;
  durationMs: number;
  cacheHit?: boolean;
};

export type AiDocumentType = 'cv' | 'jd';

export type AiFeatureFlag = {
  feature_key: string;
  display_name: string;
  is_enabled: boolean;
  reason: string | null;
  updated_by: number | null;
  updated_at: string | null;
};

export type AiJobCreateResult = {
  job_id: string;
  status: string;
  document_type: AiDocumentType;
  document_id: string;
  version: number;
  deduplicated: boolean;
  created_at: number;
};

export type AiJobStatus = {
  job_id: string;
  status: string;
  step: string;
  progress: number;
  attempt_count: number;
  max_attempts: number;
  last_error: string | null;
  warnings: string[];
  document_type: AiDocumentType;
  document_id: string;
  version: number;
  created_at: number;
  updated_at: number;
  finished_at: number | null;
  duration_ms: number | null;
};

/** Tài liệu upsert vào Chroma: `id`/`type` bắt buộc, các field còn lại là payload. */
export type AiIndexDocument = Record<string, unknown> & {
  id: string;
  type: AiDocumentType;
};

export type AiIndexReference = {
  id: string;
  type: AiDocumentType;
};

/**
 * Client gọi service AI nội bộ (`section-aware-cv-job-matching/apps/ai`).
 *
 * - `embed`: nhúng text (dùng để tính điểm semantic full-text phía NestJS).
 * - `recommend`: Hybrid Ranking §7 ở chế độ stateless (candidates gửi kèm).
 * - `explain`: explanation có bằng chứng (§8) qua Qwen.
 */
export class AiServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly errorCode?: string,
  ) {
    super(message);
    this.name = 'AiServiceError';
  }
}

@Injectable()
export class AiRecommendationService {
  private readonly logger = new Logger(AiRecommendationService.name);

  async embed(
    texts: string[],
  ): Promise<{ model: string; vectors: AiVector[] }> {
    if (texts.length === 0) {
      return { model: '', vectors: [] };
    }

    const BATCH_SIZE = 100;
    if (texts.length <= BATCH_SIZE) {
      const payload = await this.post('/internal/embeddings', { texts });
      const data = payload as { model?: unknown; vectors?: unknown };
      const vectors = data.vectors;

      if (!Array.isArray(vectors) || vectors.length !== texts.length) {
        throw new AiServiceError(
          'AI service returned an invalid embedding payload.',
        );
      }

      return {
        model: typeof data.model === 'string' ? data.model : '',
        vectors: vectors.map((vector) =>
          Array.isArray(vector) ? vector.map((value) => Number(value)) : [],
        ),
      };
    }

    const allVectors: AiVector[] = [];
    let modelName = '';
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const payload = await this.post('/internal/embeddings', { texts: batch });
      const data = payload as { model?: unknown; vectors?: unknown };
      const vectors = data.vectors;

      if (!Array.isArray(vectors) || vectors.length !== batch.length) {
        throw new AiServiceError(
          'AI service returned an invalid embedding payload.',
        );
      }

      if (typeof data.model === 'string') {
        modelName = data.model;
      }

      for (const vector of vectors) {
        allVectors.push(
          Array.isArray(vector) ? vector.map((value) => Number(value)) : [],
        );
      }
    }

    return {
      model: modelName,
      vectors: allVectors,
    };
  }

  async recommend(input: {
    direction: 'jd2cv' | 'cv2jd';
    query: Record<string, unknown>;
    candidates?: Array<Record<string, unknown>>;
    topK: number;
    poolSize?: number;
    keywordAlpha?: number;
    ownerId?: string;
    requesterUserId?: number;
    excludeEntityIds?: number[];
    jobId?: number;
    requireKyc?: boolean;
    excludeBusy?: boolean;
    applyColdStartBoost?: boolean;
  }): Promise<AiRecommendItem[]> {
    const payload = await this.post('/internal/recommend', {
      direction: input.direction,
      query: input.query,
      ...(input.candidates && input.candidates.length > 0
        ? { candidates: input.candidates }
        : {}),
      top_k: input.topK,
      ...(input.poolSize !== undefined ? { pool_size: input.poolSize } : {}),
      ...(input.keywordAlpha !== undefined
        ? { keyword_alpha: input.keywordAlpha }
        : {}),
      ...(input.ownerId !== undefined ? { owner_id: input.ownerId } : {}),
      ...(input.requesterUserId !== undefined
        ? { requester_user_id: input.requesterUserId }
        : {}),
      ...(input.excludeEntityIds && input.excludeEntityIds.length > 0
        ? { exclude_entity_ids: input.excludeEntityIds }
        : {}),
      ...(input.jobId !== undefined ? { job_id: input.jobId } : {}),
      ...(input.requireKyc !== undefined
        ? { require_kyc: input.requireKyc }
        : {}),
      ...(input.excludeBusy !== undefined
        ? { exclude_busy: input.excludeBusy }
        : {}),
      ...(input.applyColdStartBoost !== undefined
        ? { apply_cold_start_boost: input.applyColdStartBoost }
        : {}),
    });

    const results = (payload as { results?: unknown }).results;
    if (!Array.isArray(results)) {
      throw new AiServiceError(
        'AI service returned an invalid recommendation payload.',
      );
    }

    return results as AiRecommendItem[];
  }

  async explain(
    job: Record<string, unknown>,
    cv: Record<string, unknown>,
    match?: Record<string, unknown>,
    meta?: {
      sourceType?: AiDocumentType;
      sourceId?: string;
      sourceVersion?: string;
      targetType?: AiDocumentType;
      targetId?: string;
      targetVersion?: string;
      userId?: number;
      viewerRole?: 'freelancer' | 'client';
    },
  ): Promise<AiExplanation> {
    const payload = await this.post('/internal/explain', {
      job,
      cv,
      match,
      ...(meta?.sourceType ? { source_type: meta.sourceType } : {}),
      ...(meta?.sourceId ? { source_id: meta.sourceId } : {}),
      ...(meta?.sourceVersion ? { source_version: meta.sourceVersion } : {}),
      ...(meta?.targetType ? { target_type: meta.targetType } : {}),
      ...(meta?.targetId ? { target_id: meta.targetId } : {}),
      ...(meta?.targetVersion ? { target_version: meta.targetVersion } : {}),
      ...(meta?.userId !== undefined ? { user_id: meta.userId } : {}),
      ...(meta?.viewerRole ? { viewer_role: meta.viewerRole } : {}),
    });

    const data = payload as {
      ready?: unknown;
      summary?: unknown;
      actionable_tip?: unknown;
      matched_skills?: unknown;
      missing_skills?: unknown;
      claims?: unknown;
      fallback_reason?: unknown;
      model?: unknown;
      duration_ms?: unknown;
      cache_hit?: unknown;
    };

    const claims = Array.isArray(data.claims) ? data.claims : [];

    return {
      ready: Boolean(data.ready),
      summary: typeof data.summary === 'string' ? data.summary : null,
      actionableTip:
        typeof data.actionable_tip === 'string' ? data.actionable_tip : null,
      matchedSkills: Array.isArray(data.matched_skills)
        ? data.matched_skills.map((s) => String(s))
        : [],
      missingSkills: Array.isArray(data.missing_skills)
        ? data.missing_skills.map((s) => String(s))
        : [],
      claims: claims as AiExplainClaim[],
      fallbackReason:
        typeof data.fallback_reason === 'string' ? data.fallback_reason : null,
      model: typeof data.model === 'string' ? data.model : '',
      durationMs: Number(data.duration_ms ?? 0),
      cacheHit: Boolean(data.cache_hit),
    };
  }

  getServiceBaseUrl(): string {
    return AI_SERVICE_URL;
  }

  getAuthHeaders(): Record<string, string> {
    return aiInternalAuthHeaders();
  }

  async enqueuePayloadJob(input: {
    documentType: AiDocumentType;
    documentId: string;
    version?: number;
    ownerId?: string;
    visibility?: 'public' | 'private' | 'unlisted';
    title?: string;
    payload: Record<string, unknown>;
    jobType?: 'index_doc' | 'refresh_match' | 'bulk_reindex';
  }): Promise<AiJobCreateResult> {
    const data = await this.post('/internal/jobs/payload', {
      document_type: input.documentType,
      document_id: input.documentId,
      version: input.version ?? 1,
      owner_id: input.ownerId ?? null,
      visibility: input.visibility ?? 'public',
      title: input.title ?? null,
      payload: input.payload,
      job_type: input.jobType ?? 'index_doc',
    });
    return data as AiJobCreateResult;
  }

  async getJobStatus(jobId: string): Promise<AiJobStatus> {
    return (await this.request(
      'GET',
      `/internal/jobs/${encodeURIComponent(jobId)}`,
    )) as AiJobStatus;
  }

  async cancelJob(jobId: string): Promise<AiJobStatus> {
    return (await this.request(
      'DELETE',
      `/internal/jobs/${encodeURIComponent(jobId)}`,
    )) as AiJobStatus;
  }

  async retryJob(jobId: string): Promise<AiJobStatus> {
    return (await this.post(
      `/internal/jobs/${encodeURIComponent(jobId)}/retry`,
      {},
    )) as AiJobStatus;
  }

  async dismissRecommendation(input: {
    userId: number;
    targetType: AiDocumentType;
    targetId: number;
    reason?: string;
  }): Promise<Record<string, unknown>> {
    return (await this.post('/internal/dismiss', {
      user_id: input.userId,
      target_type: input.targetType,
      target_id: input.targetId,
      ...(input.reason ? { reason: input.reason } : {}),
    })) as Record<string, unknown>;
  }

  async listFeatureFlags(): Promise<{ flags: AiFeatureFlag[] }> {
    return (await this.request('GET', '/internal/admin/feature-flags')) as {
      flags: AiFeatureFlag[];
    };
  }

  async updateFeatureFlag(
    featureKey: string,
    input: { isEnabled: boolean; reason?: string; updatedBy?: number },
  ): Promise<{ flag: AiFeatureFlag }> {
    return (await this.request(
      'PATCH',
      `/internal/admin/feature-flags/${encodeURIComponent(featureKey)}`,
      {
        is_enabled: input.isEnabled,
        reason: input.reason ?? null,
        updated_by: input.updatedBy ?? null,
      },
    )) as { flag: AiFeatureFlag };
  }

  async clearAiCache(
    scope: 'all' | 'explanations' | 'recommendations' = 'all',
  ): Promise<{ cleared: { explanations: number; recommendations: number } }> {
    return (await this.post('/internal/admin/cache/clear', { scope })) as {
      cleared: { explanations: number; recommendations: number };
    };
  }

  async getUsageSummary(days = 1): Promise<Record<string, unknown>> {
    return (await this.request(
      'GET',
      `/internal/admin/usage-summary?days=${encodeURIComponent(String(days))}`,
    )) as Record<string, unknown>;
  }

  async getErrorLogs(
    limit = 50,
    featureKey?: string,
  ): Promise<{ logs: Array<Record<string, unknown>> }> {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (featureKey) qs.set('feature_key', featureKey);
    return (await this.request(
      'GET',
      `/internal/admin/error-logs?${qs.toString()}`,
    )) as {
      logs: Array<Record<string, unknown>>;
    };
  }

  async getQueueOverview(
    status?: string,
    limit = 50,
  ): Promise<Record<string, unknown>> {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (status) qs.set('status', status);
    return (await this.request(
      'GET',
      `/internal/admin/queue?${qs.toString()}`,
    )) as Record<string, unknown>;
  }

  async controlQueue(
    action: 'pause' | 'resume' | 'retry-failed' | 'cancel-pending',
  ): Promise<Record<string, unknown>> {
    return (await this.post(`/internal/admin/queue/${action}`, {})) as Record<
      string,
      unknown
    >;
  }

  async bulkReindex(
    documents: AiIndexDocument[],
    version = 1,
  ): Promise<{
    enqueued: number;
    deduplicated: number;
    total: number;
    job_ids: string[];
  }> {
    return (await this.post('/internal/admin/reindex', {
      documents,
      version,
    })) as {
      enqueued: number;
      deduplicated: number;
      total: number;
      job_ids: string[];
    };
  }

  async debugScore(input: {
    direction: 'jd2cv' | 'cv2jd';
    query: Record<string, unknown>;
    candidate: Record<string, unknown>;
  }): Promise<Record<string, unknown>> {
    return (await this.post('/internal/admin/debug-score', input)) as Record<
      string,
      unknown
    >;
  }

  /**
   * Upsert CV/JD vào Chroma + payload store của AI service (`/internal/index`).
   * Trả về số tài liệu đã nạp; rỗng thì bỏ qua để tránh request vô nghĩa.
   */
  async indexDocuments(
    documents: AiIndexDocument[],
  ): Promise<{ indexed: number }> {
    if (documents.length === 0) {
      return { indexed: 0 };
    }

    const payload = await this.post('/internal/index', { documents });
    const data = payload as { indexed?: unknown };

    return {
      indexed: typeof data.indexed === 'number' ? data.indexed : 0,
    };
  }

  /** Xoá CV/JD khỏi Chroma + payload store của AI service (`/internal/index/delete`). */
  async deleteDocuments(
    documents: AiIndexReference[],
  ): Promise<{ deleted: number }> {
    if (documents.length === 0) {
      return { deleted: 0 };
    }

    const payload = await this.post('/internal/index/delete', { documents });
    const data = payload as { deleted?: unknown };

    return {
      deleted: typeof data.deleted === 'number' ? data.deleted : 0,
    };
  }

  /** Cosine similarity, chuẩn hoá về [0, 1] cho phù hợp thang điểm semantic. */
  cosine(a: AiVector, b: AiVector): number {
    if (a.length === 0 || b.length === 0 || a.length !== b.length) {
      return 0;
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i += 1) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));
    const normalized = (cosine + 1) / 2;

    return Math.min(1, Math.max(0, normalized));
  }

  private async post(
    path: string,
    body: Record<string, unknown>,
  ): Promise<unknown> {
    return this.request('POST', path, body);
  }

  private async request(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: Record<string, unknown>,
  ): Promise<unknown> {
    let response: Response;

    try {
      response = await fetch(`${AI_SERVICE_URL}${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...aiInternalAuthHeaders(),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(`AI service unreachable at ${path}`, error);
      throw new AiServiceError('AI service is unreachable.');
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      let errorCode: string | undefined;
      try {
        const parsed = JSON.parse(errorText) as { detail?: unknown };
        if (typeof parsed.detail === 'string') {
          errorCode = parsed.detail;
        }
      } catch {
        // non-JSON error body
      }
      this.logger.error(
        `AI service failed at ${path} (${response.status}): ${errorText}`,
      );
      throw new AiServiceError(
        `AI service failed (${response.status}): ${errorText}`,
        response.status,
        errorCode,
      );
    }

    try {
      return (await response.json()) as unknown;
    } catch {
      throw new AiServiceError('AI service returned an invalid JSON response.');
    }
  }
}
