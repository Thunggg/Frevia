import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  RecommendedFreelancerResponseType,
  RecommendedJobResponseType,
  RoleName,
  ViewRecommendedFreelancersQueryType,
  ViewRecommendedJobsQueryType,
} from '@shared/types';

import {
  AiRecommendationService,
  AiRecommendItem,
} from '../../shared/services/ai-recommendation.service';
import {
  FreelancerProfileNotFoundException,
  JobForRecommendationNotFoundException,
  RecommendationForbiddenException,
  RecommendationNotFoundException,
  RecommendationRoleNotAllowedException,
} from './recommendation.error';
import {
  buildCvPayload,
  buildCvText,
  buildJobPayload,
  buildJobText,
} from './recommendation.payload';
import {
  CachedRecommendationRow,
  FreelancerDocument,
  JobDocument,
  RecommendationRepository,
} from './recommendation.repo';

const RANKING_VERSION = 'hybrid-2.0.0-pgvector';
const FALLBACK_CANDIDATES = 50;
const PGVECTOR_POOL_SIZE = 100;
const DEFAULT_EMBED_MODEL = 'BAAI/bge-m3';
const REFRESH_COOLDOWN_MS = 30_000;
const REFRESH_BG_POLL_MS = 1_500;
const REFRESH_BG_TIMEOUT_MS = 120_000;
const EXPLAIN_RATE_WINDOW_MS = 60_000;
const EXPLAIN_MAX_REQUESTS_PER_WINDOW = 10;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MIN_RECOMMENDATION_SCORE = 0.25;

type ActiveRefreshEntry = {
  jobId: string;
  documentId: string;
  version: number;
  startedAt: number;
};

@Injectable()
export class RecommendationService {
  private readonly logger = new Logger(RecommendationService.name);
  private readonly refreshTimestamps = new Map<string, number>();
  private readonly activeRefreshJobs = new Map<string, ActiveRefreshEntry>();
  private readonly explainRequestTimestamps = new Map<number, number[]>();

  constructor(
    private readonly repository: RecommendationRepository,
    private readonly ai: AiRecommendationService,
  ) {}

  async getRecommendedJobs(
    userId: number,
    roleName: string,
    query: ViewRecommendedJobsQueryType,
  ): Promise<RecommendedJobResponseType> {
    if (roleName !== RoleName.FREELANCER) {
      throw RecommendationRoleNotAllowedException();
    }

    const cv = await this.repository.findFreelancerByUserId(userId);
    if (!cv) {
      throw FreelancerProfileNotFoundException();
    }

    // Cache-First (24h TTL): return saved recommendations immediately unless ?fresh=true
    if (!query.fresh) {
      const cached = await this.loadCachedJobs(userId, cv.profileId, query.limit, {
        withinTtl: true,
      });
      if (cached && cached.data.length > 0) {
        return {
          data: cached.data,
          updatedAt: cached.updatedAt,
          fromCache: true,
          notice: null,
        };
      }
      // If cache was empty or all cached jobs were dismissed/applied/closed -> fall through to AI
    }

    try {
      // Stage 1 + 2 via pgvector (HNSW + live hard filters + dismissals) when indexed
      let rankedItems: Array<{ doc: JobDocument; item: AiRecommendItem }> = [];
      let embeddingModel = DEFAULT_EMBED_MODEL;
      let usedPgvector = false;

      if (typeof this.repository.findJobsByIds === 'function') {
        const pgResults = await this.ai.recommend({
          direction: 'cv2jd',
          query: { id: `cv_${cv.profileId}`, ...buildCvPayload(cv) },
          topK: query.limit,
          poolSize: PGVECTOR_POOL_SIZE,
          ownerId: String(userId),
          requesterUserId: userId,
        });
        usedPgvector = true;
        const jobIds = pgResults
          .map((r) => parseEntityId(r.id, 'jd'))
          .filter((id): id is number => id !== null);
        if (jobIds.length > 0) {
          const docs = await this.repository.findJobsByIds(jobIds);
          const byId = new Map(docs.map((d) => [d.id, d] as const));
          rankedItems = pgResults.flatMap((item) => {
            const id = parseEntityId(item.id, 'jd');
            const doc = id !== null ? byId.get(id) : undefined;
            return doc ? [{ doc, item }] : [];
          });
        }
      }

      // Stateless fallback only when pgvector retrieval was not used (avoids 60s+ CPU re-encoding on genuine 0-match queries)
      if (!usedPgvector && rankedItems.length === 0) {
        const jobs = await this.repository.listOpenJobs({
          excludeClientId: userId,
          excludeAppliedByUserId: userId,
          limit: FALLBACK_CANDIDATES,
          skillNames: cv.skills.map((s) => s.name),
        });
        if (jobs.length === 0) {
          return { data: [], updatedAt: new Date().toISOString(), fromCache: false, notice: null };
        }
        const result = await this.rank({
          direction: 'cv2jd',
          queryPayload: buildCvPayload(cv),
          queryText: buildCvText(cv),
          candidates: jobs.map((job) => ({
            key: `jd_${job.id}`,
            doc: job,
            payload: buildJobPayload(job),
            text: buildJobText(job),
          })),
          topK: query.limit,
        });
        rankedItems = result.items;
        embeddingModel = result.embeddingModel || DEFAULT_EMBED_MODEL;
      }

      rankedItems = rankedItems.filter(
        ({ item }) => safe(item.score) >= MIN_RECOMMENDATION_SCORE,
      );

      // Clear stale cached recommendations for this freelancer before persisting fresh results
      await this.repository
        .clearCachedRecommendations?.({
          requesterId: userId,
          sourceType: 'CV',
          sourceDocumentId: cv.profileId,
          targetType: 'JOB',
        })
        .catch(() => undefined);

      if (rankedItems.length === 0) {
        return { data: [], updatedAt: new Date().toISOString(), fromCache: false, notice: null };
      }

      const nowIso = new Date().toISOString();
      const saved: Array<{ id: number; targetDocumentId: number }> =
        await this.repository
          .saveRecommendations(
            rankedItems.map(({ item, doc }) => ({
              requesterId: userId,
              sourceType: 'CV',
              sourceDocumentId: cv.profileId,
              targetType: 'JOB',
              targetDocumentId: doc.id,
              semanticScore: safe(item.components.semantic),
              skillScore: safe(item.components.skills),
              experienceScore: safe(item.components.experience),
              budgetScore: safe(item.components.budget),
              preferenceScore: safe(item.components.preferences),
              finalScore: safe(item.score),
              rankingVersion: RANKING_VERSION,
              embeddingModel,
            })),
          )
          .catch((err) => {
            this.logger.error('Failed to save recommendations', err);
            return [];
          });

      const savedByTarget = new Map<number, number>(
        saved.map((row) => [row.targetDocumentId, row.id] as const),
      );

      return {
        data: rankedItems.map(({ doc, item }) => ({
          recommendationId: savedByTarget.get(doc.id) ?? null,
          score: safe(item.score),
          components: normalizeComponents(item),
          job: {
            id: doc.id,
            slug: doc.slug,
            title: doc.title,
            description: doc.description,
            budgetMin: doc.budgetMin,
            budgetMax: doc.budgetMax,
            budgetType: doc.budgetType,
            status: doc.status,
            skills: doc.skills,
            createdAt: doc.createdAt,
          },
        })),
        updatedAt: nowIso,
        fromCache: false,
        notice: null,
      };
    } catch (error) {
      const disabled =
        error instanceof Error && error.message.includes('AI_FEATURE_DISABLED');
      const notice = disabled
        ? 'AI_FEATURE_DISABLED'
        : 'AI_SERVICE_UNAVAILABLE';

      this.logger.warn(
        `Failed to rank jobs via AI service for user ${userId}, falling back to cached/latest jobs (Graceful Degradation): ${
          error instanceof Error ? error.message : error
        }`,
      );

      const cached = await this.loadCachedJobs(userId, cv.profileId, query.limit, {
        withinTtl: false,
      });
      if (cached && cached.data.length > 0) {
        return {
          data: cached.data,
          updatedAt: cached.updatedAt,
          fromCache: true,
          notice,
        };
      }

      const fallbackJobs = await this.repository.listOpenJobs({
        excludeClientId: userId,
        excludeAppliedByUserId: userId,
        limit: FALLBACK_CANDIDATES,
        skillNames: cv.skills.map((s) => s.name),
      });

      const fallback = await this.rankFromCache({
        requesterId: userId,
        sourceType: 'CV',
        sourceDocumentId: cv.profileId,
        targetType: 'JOB',
        candidates: fallbackJobs,
        getId: (job) => job.id,
        limit: query.limit,
      });

      return {
        data: fallback.map(({ doc, recommendationId, score, components }) => ({
          recommendationId,
          score,
          components,
          job: {
            id: doc.id,
            slug: doc.slug,
            title: doc.title,
            description: doc.description,
            budgetMin: doc.budgetMin,
            budgetMax: doc.budgetMax,
            budgetType: doc.budgetType,
            status: doc.status,
            skills: doc.skills,
            createdAt: doc.createdAt,
          },
        })),
        updatedAt: null,
        fromCache: true,
        notice,
      };
    }
  }

  async getRecommendedFreelancers(
    userId: number,
    roleName: string,
    query: ViewRecommendedFreelancersQueryType,
  ): Promise<RecommendedFreelancerResponseType> {
    if (roleName !== RoleName.CLIENT) {
      throw RecommendationRoleNotAllowedException();
    }

    const job = await this.repository.findJobById(query.jobId);
    if (!job) {
      throw JobForRecommendationNotFoundException();
    }

    if (job.clientId !== userId) {
      throw RecommendationForbiddenException();
    }

    if (job.status !== 'OPEN') {
      return { data: [], updatedAt: null, fromCache: false, notice: null };
    }

    // Cache-First (24h TTL): return saved recommendations immediately unless ?fresh=true
    if (!query.fresh) {
      const cached = await this.loadCachedFreelancers(userId, job.id, query.limit, {
        withinTtl: true,
      });
      if (cached && cached.data.length > 0) {
        return {
          data: cached.data,
          updatedAt: cached.updatedAt,
          fromCache: true,
          notice: null,
        };
      }
    }

    try {
      let rankedItems: Array<{ doc: FreelancerDocument; item: AiRecommendItem }> =
        [];
      let embeddingModel = DEFAULT_EMBED_MODEL;
      let usedPgvector = false;

      if (typeof this.repository.findFreelancersByProfileIds === 'function') {
        const pgResults = await this.ai.recommend({
          direction: 'jd2cv',
          query: { id: `jd_${job.id}`, ...buildJobPayload(job) },
          topK: query.limit,
          poolSize: PGVECTOR_POOL_SIZE,
          ownerId: String(userId),
          requesterUserId: userId,
          jobId: job.id,
          requireKyc: true,
          excludeBusy: true,
        });
        usedPgvector = true;
        const profileIds = pgResults
          .map((r) => parseEntityId(r.id, 'cv'))
          .filter((id): id is number => id !== null);
        if (profileIds.length > 0) {
          const docs =
            await this.repository.findFreelancersByProfileIds(profileIds);
          const byId = new Map(docs.map((d) => [d.profileId, d] as const));
          rankedItems = pgResults.flatMap((item) => {
            const id = parseEntityId(item.id, 'cv');
            const doc = id !== null ? byId.get(id) : undefined;
            return doc ? [{ doc, item }] : [];
          });
        }
      }

      // Stateless fallback only when pgvector retrieval was not used (avoids 60s+ CPU re-encoding on genuine 0-match jobs)
      if (!usedPgvector && rankedItems.length === 0) {
        const freelancers = await this.repository.listFreelancers({
          excludeUserId: userId,
          requireKyc: true,
          excludeBusy: true,
          limit: FALLBACK_CANDIDATES,
          skillNames: job.skills,
        });
        if (freelancers.length === 0) {
          return { data: [], updatedAt: new Date().toISOString(), fromCache: false, notice: null };
        }
        const result = await this.rank({
          direction: 'jd2cv',
          queryPayload: buildJobPayload(job),
          queryText: buildJobText(job),
          candidates: freelancers.map((cv) => ({
            key: `cv_${cv.profileId}`,
            doc: cv,
            payload: buildCvPayload(cv),
            text: buildCvText(cv),
          })),
          topK: query.limit,
        });
        rankedItems = result.items;
        embeddingModel = result.embeddingModel || DEFAULT_EMBED_MODEL;
      }

      rankedItems = rankedItems.filter(
        ({ item }) => safe(item.score) >= MIN_RECOMMENDATION_SCORE,
      );

      // Clear stale cached candidates for this job before persisting fresh results
      await this.repository
        .clearCachedRecommendations?.({
          requesterId: userId,
          sourceType: 'JOB',
          sourceDocumentId: job.id,
          targetType: 'CV',
        })
        .catch(() => undefined);

      if (rankedItems.length === 0) {
        return { data: [], updatedAt: new Date().toISOString(), fromCache: false, notice: null };
      }

      const nowIso = new Date().toISOString();
      const saved: Array<{ id: number; targetDocumentId: number }> =
        await this.repository
          .saveRecommendations(
            rankedItems.map(({ item, doc }) => ({
              requesterId: userId,
              sourceType: 'JOB',
              sourceDocumentId: job.id,
              targetType: 'CV',
              targetDocumentId: doc.profileId,
              semanticScore: safe(item.components.semantic),
              skillScore: safe(item.components.skills),
              experienceScore: safe(item.components.experience),
              budgetScore: safe(item.components.budget),
              preferenceScore: safe(item.components.preferences),
              finalScore: safe(item.score),
              rankingVersion: RANKING_VERSION,
              embeddingModel,
            })),
          )
          .catch((err) => {
            this.logger.error('Failed to save recommendations', err);
            return [];
          });

      const savedByTarget = new Map<number, number>(
        saved.map((row) => [row.targetDocumentId, row.id] as const),
      );

      return {
        data: rankedItems.map(({ doc, item }) => ({
          recommendationId: savedByTarget.get(doc.profileId) ?? null,
          score: safe(item.score),
          components: normalizeComponents(item),
          profileId: doc.profileId,
          userId: doc.userId,
          displayName: doc.displayName,
          avatarUrl: doc.avatarUrl,
          title: doc.title,
          skills: doc.skills.map((skill) => ({
            name: skill.name,
            proficiencyLevel: skill.proficiencyLevel,
          })),
        })),
        updatedAt: nowIso,
        fromCache: false,
        notice: null,
      };
    } catch (error) {
      const disabled =
        error instanceof Error && error.message.includes('AI_FEATURE_DISABLED');
      const notice = disabled
        ? 'AI_FEATURE_DISABLED'
        : 'AI_SERVICE_UNAVAILABLE';

      this.logger.warn(
        `Failed to rank freelancers via AI service for user ${userId}, falling back to cached/skill list (Graceful Degradation): ${
          error instanceof Error ? error.message : error
        }`,
      );

      const cached = await this.loadCachedFreelancers(userId, job.id, query.limit, {
        withinTtl: false,
      });
      if (cached && cached.data.length > 0) {
        return {
          data: cached.data,
          updatedAt: cached.updatedAt,
          fromCache: true,
          notice,
        };
      }

      const fallbackFreelancers = await this.repository.listFreelancers({
        excludeUserId: userId,
        requireKyc: true,
        excludeBusy: true,
        limit: FALLBACK_CANDIDATES,
        skillNames: job.skills,
      });

      const fallback = await this.rankFromCache({
        requesterId: userId,
        sourceType: 'JOB',
        sourceDocumentId: job.id,
        targetType: 'CV',
        candidates: fallbackFreelancers,
        getId: (doc) => doc.profileId,
        limit: query.limit,
      });

      return {
        data: fallback.map(({ doc, recommendationId, score, components }) => ({
          recommendationId,
          score,
          components,
          profileId: doc.profileId,
          userId: doc.userId,
          displayName: doc.displayName,
          avatarUrl: doc.avatarUrl,
          title: doc.title,
          skills: doc.skills.map((skill) => ({
            name: skill.name,
            proficiencyLevel: skill.proficiencyLevel,
          })),
        })),
        updatedAt: null,
        fromCache: true,
        notice,
      };
    }
  }

  private normalizeExplainLocale(locale?: string): 'en' | 'vi' | undefined {
    const normalized = locale?.trim().toLowerCase();
    if (!normalized) return undefined;
    if (normalized.startsWith('en')) return 'en';
    if (normalized.startsWith('vi')) return 'vi';
    return undefined;
  }

  async getExplanation(
    userId: number,
    recommendationId: number,
    locale?: string,
  ) {
    const recommendation =
      await this.repository.findRecommendationById(recommendationId);

    if (!recommendation) {
      throw RecommendationNotFoundException();
    }

    if (recommendation.requesterId !== userId) {
      throw RecommendationForbiddenException();
    }

    this.assertExplainRateLimit(userId);

    const jobId =
      recommendation.sourceType === 'JOB'
        ? recommendation.sourceDocumentId
        : recommendation.targetDocumentId;
    const profileId =
      recommendation.sourceType === 'CV'
        ? recommendation.sourceDocumentId
        : recommendation.targetDocumentId;

    const [job, cv] = await Promise.all([
      this.repository.findJobById(jobId),
      this.repository.findFreelancerByProfileId(profileId),
    ]);

    if (!job || !cv) {
      throw RecommendationNotFoundException();
    }

    const viewerRole: 'freelancer' | 'client' =
      recommendation.sourceType === 'CV' ? 'freelancer' : 'client';
    const { matchedSkills: localMatched, missingSkills: localMissing } =
      computeLocalSkillOverlap(job, cv);

    const explanation = await this.ai
      .explain(
        buildJobPayload(job),
        buildCvPayload(cv),
        {
          score: safe(recommendation.finalScore) * 100,
          components: {
            semantic: safe(recommendation.semanticScore),
            skills: safe(recommendation.skillScore),
            experience: safe(recommendation.experienceScore),
            budget: safe(recommendation.budgetScore),
            preferences: safe(recommendation.preferenceScore),
          },
        },
        {
          sourceType: 'jd',
          sourceId: `jd_${job.id}`,
          targetType: 'cv',
          targetId: `cv_${cv.profileId}`,
          userId,
          viewerRole,
          ...(this.normalizeExplainLocale(locale)
            ? { locale: this.normalizeExplainLocale(locale) }
            : {}),
        },
      )
      .catch((err) => {
        this.logger.warn(
          `AI explain failed: ${err instanceof Error ? err.message : err}`,
        );
        const disabled =
          err instanceof Error && err.message.includes('AI_FEATURE_DISABLED');
        return {
          ready: false,
          summary: null,
          actionableTip: null,
          matchedSkills: localMatched,
          missingSkills: localMissing,
          claims: [],
          fallbackReason: disabled
            ? 'AI_FEATURE_DISABLED'
            : 'AI service explanation unavailable',
          model: '',
          durationMs: 0,
          cacheHit: false,
        };
      });

    return {
      ready: explanation.ready,
      summary: explanation.summary,
      actionableTip: explanation.actionableTip ?? null,
      matchedSkills: Array.isArray(explanation.matchedSkills)
        ? explanation.matchedSkills
        : localMatched,
      missingSkills: Array.isArray(explanation.missingSkills)
        ? explanation.missingSkills
        : localMissing,
      claims: explanation.claims.map((claim) => ({
        statement: claim.statement,
        verdict: claim.verdict,
        evidence: claim.evidence ?? null,
        source: claim.source ?? null,
        confidence: claim.confidence ?? null,
      })),
      fallbackReason: explanation.fallbackReason,
      model: explanation.model,
      durationMs: explanation.durationMs,
      cacheHit: Boolean(explanation.cacheHit),
    };
  }

  /** UC-44.02: Manually trigger recalculation of Best Matches with rate-limit, in-flight dedup & background cache refresh */
  async refreshBestMatches(userId: number, roleName: string) {
    if (roleName !== RoleName.FREELANCER) {
      throw RecommendationRoleNotAllowedException();
    }
    const cv = await this.repository.findFreelancerByUserId(userId);
    if (!cv) {
      throw FreelancerProfileNotFoundException();
    }
    const cooldownKey = `cv_${cv.profileId}`;

    // In-flight deduplication: if a refresh task is already running for this freelancer,
    // return the active jobId so the UI reconnects cleanly instead of spawning a duplicate.
    const existing = this.activeRefreshJobs.get(cooldownKey);
    if (
      existing &&
      Date.now() - existing.startedAt < REFRESH_BG_TIMEOUT_MS
    ) {
      return {
        jobId: existing.jobId,
        status: 'PROCESSING',
        documentId: existing.documentId,
        version: existing.version,
        cooldownSeconds: Math.ceil(REFRESH_COOLDOWN_MS / 1000),
        resumed: true,
      };
    }

    this.assertRefreshCooldownReady(cooldownKey);

    const version = Math.max(1, Math.floor(Date.now() / 1000) % 999999);
    let created;
    try {
      await this.ai.checkHealth();
      created = await this.ai.enqueuePayloadJob({
        documentType: 'cv',
        documentId: `cv_${cv.profileId}`,
        version,
        ownerId: String(userId),
        visibility: 'public',
        title: cv.title ?? undefined,
        payload: buildCvPayload(cv),
        jobType: 'refresh_match',
      });
    } catch (error) {
      throw this.toAiUnavailableException(error);
    }
    this.markRefreshCooldown(cooldownKey);

    this.startBackgroundRefreshCompletion(
      cooldownKey,
      {
        jobId: created.job_id,
        documentId: created.document_id,
        version: created.version,
        startedAt: Date.now(),
      },
      async () => {
        await this.getRecommendedJobs(userId, roleName, {
          limit: 5,
          fresh: true,
        });
      },
    );

    return {
      jobId: created.job_id,
      status: created.status,
      documentId: created.document_id,
      version: created.version,
      cooldownSeconds: Math.ceil(REFRESH_COOLDOWN_MS / 1000),
    };
  }

  /** UC-44.04: Re-scan & re-rank recommended freelancers with rate-limit, in-flight dedup & background cache refresh */
  async refreshRecommendedFreelancers(
    userId: number,
    roleName: string,
    jobId: number,
  ) {
    if (roleName !== RoleName.CLIENT) {
      throw RecommendationRoleNotAllowedException();
    }
    const job = await this.repository.findJobById(jobId);
    if (!job) {
      throw JobForRecommendationNotFoundException();
    }
    if (job.clientId !== userId) {
      throw RecommendationForbiddenException();
    }
    if (job.status !== 'OPEN') {
      throw new BadRequestException({
        code: 'JOB_NOT_OPEN',
        message: 'Only open jobs can refresh AI recommended candidates.',
      });
    }
    const cooldownKey = `jd_${job.id}`;

    // In-flight deduplication: reuse active refresh task for this job if still running.
    const existing = this.activeRefreshJobs.get(cooldownKey);
    if (
      existing &&
      Date.now() - existing.startedAt < REFRESH_BG_TIMEOUT_MS
    ) {
      return {
        jobId: existing.jobId,
        status: 'PROCESSING',
        documentId: existing.documentId,
        version: existing.version,
        cooldownSeconds: Math.ceil(REFRESH_COOLDOWN_MS / 1000),
        resumed: true,
      };
    }

    this.assertRefreshCooldownReady(cooldownKey);

    const version = Math.max(1, Math.floor(Date.now() / 1000) % 999999);
    let created;
    try {
      await this.ai.checkHealth();
      created = await this.ai.enqueuePayloadJob({
        documentType: 'jd',
        documentId: `jd_${job.id}`,
        version,
        ownerId: String(userId),
        visibility: 'public',
        title: job.title,
        payload: buildJobPayload(job),
        jobType: 'refresh_match',
      });
    } catch (error) {
      throw this.toAiUnavailableException(error);
    }
    this.markRefreshCooldown(cooldownKey);

    this.startBackgroundRefreshCompletion(
      cooldownKey,
      {
        jobId: created.job_id,
        documentId: created.document_id,
        version: created.version,
        startedAt: Date.now(),
      },
      async () => {
        await this.getRecommendedFreelancers(userId, roleName, {
          jobId: job.id,
          limit: 10,
          fresh: true,
        });
      },
    );

    return {
      jobId: created.job_id,
      status: created.status,
      documentId: created.document_id,
      version: created.version,
      cooldownSeconds: Math.ceil(REFRESH_COOLDOWN_MS / 1000),
    };
  }

  /**
   * Detached background watcher: once the AI indexing job finishes (`READY`),
   * automatically refreshes `public."Recommendation"` cache in PostgreSQL even
   * if the user closed the browser tab mid-refresh.
   */
  private startBackgroundRefreshCompletion(
    key: string,
    entry: ActiveRefreshEntry,
    onReady: () => Promise<void>,
  ): void {
    this.activeRefreshJobs.set(key, entry);
    void (async () => {
      const deadline = Date.now() + REFRESH_BG_TIMEOUT_MS;
      try {
        while (Date.now() < deadline) {
          let statusRes: { status?: string } | null = null;
          try {
            statusRes = await this.ai.getJobStatus(entry.jobId);
          } catch {
            // Transient poll error; wait and retry
          }
          const st = statusRes?.status;
          if (st === 'READY') {
            try {
              await onReady();
            } catch (err) {
              this.logger.warn(
                `Background cache refresh failed for ${key} (${entry.jobId}): ${
                  err instanceof Error ? err.message : err
                }`,
              );
            }
            return;
          }
          if (st === 'FAILED' || st === 'CANCELLED') {
            return;
          }
          await new Promise<void>((resolve) => {
            const t = setTimeout(resolve, REFRESH_BG_POLL_MS);
            t.unref?.();
          });
        }
      } finally {
        const cur = this.activeRefreshJobs.get(key);
        if (cur?.jobId === entry.jobId) {
          this.activeRefreshJobs.delete(key);
        }
      }
    })();
  }

  /** UC-44.06: Poll / cancel / retry / stream real-time matching progress */
  async getJobProgress(jobId: string) {
    try {
      return await this.ai.getJobStatus(jobId);
    } catch (error) {
      throw this.toAiUnavailableException(error);
    }
  }

  async cancelJobProgress(jobId: string) {
    try {
      return await this.ai.cancelJob(jobId);
    } catch (error) {
      throw this.toAiUnavailableException(error);
    }
  }

  async retryJobProgress(jobId: string) {
    try {
      return await this.ai.retryJob(jobId);
    } catch (error) {
      throw this.toAiUnavailableException(error);
    }
  }

  async proxyJobProgressStream(jobId: string, res: Response): Promise<void> {
    const url = `${this.ai.getServiceBaseUrl()}/internal/jobs/${encodeURIComponent(jobId)}/stream`;
    await this.proxySse(url, { method: 'GET' }, res);
  }

  /** UC-44.05: SSE streaming proxy for AI Match Explanation */
  async proxyExplanationStream(
    userId: number,
    recommendationId: number,
    res: Response,
    locale?: string,
  ): Promise<void> {
    const recommendation =
      await this.repository.findRecommendationById(recommendationId);
    if (!recommendation) {
      throw RecommendationNotFoundException();
    }
    if (recommendation.requesterId !== userId) {
      throw RecommendationForbiddenException();
    }

    const jobId =
      recommendation.sourceType === 'JOB'
        ? recommendation.sourceDocumentId
        : recommendation.targetDocumentId;
    const profileId =
      recommendation.sourceType === 'CV'
        ? recommendation.sourceDocumentId
        : recommendation.targetDocumentId;

    const [job, cv] = await Promise.all([
      this.repository.findJobById(jobId),
      this.repository.findFreelancerByProfileId(profileId),
    ]);
    if (!job || !cv) {
      throw RecommendationNotFoundException();
    }

    const { matchedSkills: localMatched, missingSkills: localMissing } =
      computeLocalSkillOverlap(job, cv);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendFallbackDone = (reason: string) => {
      if (res.writableEnded) return;
      res.write(
        `event: done\ndata: ${JSON.stringify({
          ready: false,
          summary: null,
          actionable_tip: null,
          matched_skills: localMatched,
          missing_skills: localMissing,
          claims: [],
          fallback_reason: reason,
          model: '',
          duration_ms: 0,
          cache_hit: false,
        })}\n\n`,
      );
      res.end();
    };

    const rateCheck = this.consumeExplainRateLimit(userId);
    if (!rateCheck.allowed) {
      sendFallbackDone('EXPLAIN_RATE_LIMITED');
      return;
    }

    const controller = new AbortController();
    res.on('close', () => controller.abort());

    const url = `${this.ai.getServiceBaseUrl()}/internal/explain/stream`;
    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.ai.getAuthHeaders(),
        },
        body: JSON.stringify({
          job: buildJobPayload(job),
          cv: buildCvPayload(cv),
          match: {
            score: safe(recommendation.finalScore) * 100,
            components: {
              semantic: safe(recommendation.semanticScore),
              skills: safe(recommendation.skillScore),
              experience: safe(recommendation.experienceScore),
              budget: safe(recommendation.budgetScore),
              preferences: safe(recommendation.preferenceScore),
            },
          },
          source_type: 'jd',
          source_id: `jd_${job.id}`,
          target_type: 'cv',
          target_id: `cv_${cv.profileId}`,
          user_id: userId,
          viewer_role:
            recommendation.sourceType === 'CV' ? 'freelancer' : 'client',
          ...(this.normalizeExplainLocale(locale)
            ? { locale: this.normalizeExplainLocale(locale) }
            : {}),
        }),
        signal: controller.signal,
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text().catch(() => '');
        const disabled = errText.includes('AI_FEATURE_DISABLED');
        sendFallbackDone(
          disabled
            ? 'AI_FEATURE_DISABLED'
            : 'AI service explanation unavailable',
        );
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value, { stream: true }));
      }
      if (!res.writableEnded) {
        res.end();
      }
    } catch {
      sendFallbackDone('AI service explanation unavailable');
    }
  }

  /** UC-44.07: Hide irrelevant recommendation directly in Supabase PG (works even if AI server is offline) */
  async dismissMatch(
    userId: number,
    input: { targetType: 'cv' | 'jd'; targetId: number; reason?: string },
  ) {
    if (typeof this.repository.saveDismissal === 'function') {
      try {
        return await this.repository.saveDismissal({
          userId,
          targetType: input.targetType,
          targetId: input.targetId,
          reason: input.reason,
        });
      } catch (err) {
        this.logger.warn(
          `Direct PG dismissal failed, falling back to AI service: ${
            err instanceof Error ? err.message : err
          }`,
        );
      }
    }
    try {
      return await this.ai.dismissRecommendation({
        userId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
      });
    } catch (error) {
      throw this.toAiUnavailableException(error);
    }
  }

  private assertRefreshCooldownReady(key: string): void {
    const now = Date.now();
    const last = this.refreshTimestamps.get(key) ?? 0;
    const remainingMs = REFRESH_COOLDOWN_MS - (now - last);
    if (remainingMs > 0) {
      const retryAfterSeconds = Math.ceil(remainingMs / 1000);
      throw new HttpException(
        {
          code: 'REFRESH_COOLDOWN',
          message: `Please wait ${retryAfterSeconds} seconds before refreshing again.`,
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private markRefreshCooldown(key: string): void {
    this.refreshTimestamps.set(key, Date.now());
  }

  private consumeExplainRateLimit(userId: number): {
    allowed: boolean;
    retryAfterSeconds: number;
  } {
    const now = Date.now();
    const cutoff = now - EXPLAIN_RATE_WINDOW_MS;
    const recent = (this.explainRequestTimestamps.get(userId) ?? []).filter(
      (ts) => ts > cutoff,
    );
    if (recent.length >= EXPLAIN_MAX_REQUESTS_PER_WINDOW) {
      const oldest = recent[0] ?? now;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + EXPLAIN_RATE_WINDOW_MS - now) / 1000),
      );
      this.explainRequestTimestamps.set(userId, recent);
      return { allowed: false, retryAfterSeconds };
    }
    recent.push(now);
    this.explainRequestTimestamps.set(userId, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private assertExplainRateLimit(userId: number): void {
    const check = this.consumeExplainRateLimit(userId);
    if (!check.allowed) {
      throw new HttpException(
        {
          code: 'EXPLAIN_RATE_LIMITED',
          message: `Too many AI explanation requests. Please wait ${check.retryAfterSeconds} seconds.`,
          retryAfterSeconds: check.retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private toAiUnavailableException(error: unknown): ServiceUnavailableException {
    const raw = error instanceof Error ? error.message : String(error);
    const errorCode =
      typeof (error as { code?: unknown })?.code === 'string'
        ? (error as { code: string }).code
        : undefined;
    const disabled =
      errorCode === 'AI_FEATURE_DISABLED' || raw.includes('AI_FEATURE_DISABLED');
    const paused =
      errorCode === 'AI_WORKER_PAUSED' || raw.includes('AI_WORKER_PAUSED');
    return new ServiceUnavailableException({
      code: disabled
        ? 'AI_FEATURE_DISABLED'
        : paused
          ? 'AI_WORKER_PAUSED'
          : 'AI_SERVICE_UNAVAILABLE',
      message: disabled
        ? 'AI recommendations are temporarily under maintenance.'
        : paused
          ? 'AI processing queue is currently paused by administrator.'
          : 'AI recommendations are temporarily unavailable. Please try again later.',
    });
  }

  private async proxySse(
    url: string,
    init: RequestInit,
    res: Response,
  ): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const controller = new AbortController();
    res.on('close', () => controller.abort());

    try {
      const upstream = await fetch(url, {
        ...init,
        headers: {
          ...(init.headers as Record<string, string> | undefined),
          ...this.ai.getAuthHeaders(),
        },
        signal: controller.signal,
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text().catch(() => 'AI stream error');
        res.write(
          `event: error\ndata: ${JSON.stringify({ status: upstream.status, message: errText })}\n\n`,
        );
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value, { stream: true }));
      }
      res.end();
    } catch (error) {
      if (!res.writableEnded) {
        res.write(
          `event: error\ndata: ${JSON.stringify({ message: error instanceof Error ? error.message : 'Stream disconnected' })}\n\n`,
        );
        res.end();
      }
    }
  }

  /** Cache-First reader for Freelancer Best Matches (filters out closed, applied, and dismissed jobs). */
  private async loadCachedJobs(
    userId: number,
    profileId: number,
    limit: number,
    options: { withinTtl: boolean },
  ): Promise<{
    data: RecommendedJobResponseType['data'];
    updatedAt: string | null;
  } | null> {
    if (
      typeof this.repository.findLatestCachedForSource !== 'function' ||
      typeof this.repository.findOpenJobsByIdsForUser !== 'function'
    ) {
      return null;
    }
    const since = options.withinTtl
      ? new Date(Date.now() - CACHE_TTL_MS)
      : undefined;
    const [rows, dismissed] = await Promise.all([
      this.repository
        .findLatestCachedForSource({
          requesterId: userId,
          sourceType: 'CV',
          sourceDocumentId: profileId,
          targetType: 'JOB',
          since,
          limit: Math.max(limit * 3, 20),
        })
        .catch((): CachedRecommendationRow[] => []),
      typeof this.repository.findDismissedTargetIds === 'function'
        ? this.repository.findDismissedTargetIds(userId, 'jd')
        : Promise.resolve(new Set<number>()),
    ]);

    const candidateRows = rows.filter(
      (r) =>
        !dismissed.has(r.targetDocumentId) &&
        safe(r.finalScore) >= MIN_RECOMMENDATION_SCORE,
    );
    if (candidateRows.length === 0) {
      return null;
    }

    const docs = await this.repository.findOpenJobsByIdsForUser(
      candidateRows.map((r) => r.targetDocumentId),
      { excludeClientId: userId, excludeAppliedByUserId: userId },
    );
    const byId = new Map(docs.map((d) => [d.id, d] as const));

    let latestTs = 0;
    const items: RecommendedJobResponseType['data'] = [];
    for (const row of candidateRows) {
      const doc = byId.get(row.targetDocumentId);
      if (!doc) continue;
      if (row.createdAt && row.createdAt.getTime() > latestTs) {
        latestTs = row.createdAt.getTime();
      }
      items.push({
        recommendationId: row.id,
        score: safe(row.finalScore),
        components: {
          semantic: safe(row.semanticScore),
          skills: safe(row.skillScore),
          experience: safe(row.experienceScore),
          budget: safe(row.budgetScore),
          preferences: safe(row.preferenceScore),
          keyword: null,
        },
        job: {
          id: doc.id,
          slug: doc.slug,
          title: doc.title,
          description: doc.description,
          budgetMin: doc.budgetMin,
          budgetMax: doc.budgetMax,
          budgetType: doc.budgetType,
          status: doc.status,
          skills: doc.skills,
          createdAt: doc.createdAt,
        },
      });
      if (items.length >= limit) break;
    }

    return {
      data: items,
      updatedAt: latestTs > 0 ? new Date(latestTs).toISOString() : null,
    };
  }

  /** Cache-First reader for Client Recommended Freelancers (filters out non-KYC, BUSY, applied, and dismissed). */
  private async loadCachedFreelancers(
    userId: number,
    jobId: number,
    limit: number,
    options: { withinTtl: boolean },
  ): Promise<{
    data: RecommendedFreelancerResponseType['data'];
    updatedAt: string | null;
  } | null> {
    if (
      typeof this.repository.findLatestCachedForSource !== 'function' ||
      typeof this.repository.findEligibleFreelancersByProfileIds !== 'function'
    ) {
      return null;
    }
    const since = options.withinTtl
      ? new Date(Date.now() - CACHE_TTL_MS)
      : undefined;
    const [rows, dismissed] = await Promise.all([
      this.repository
        .findLatestCachedForSource({
          requesterId: userId,
          sourceType: 'JOB',
          sourceDocumentId: jobId,
          targetType: 'CV',
          since,
          limit: Math.max(limit * 3, 20),
        })
        .catch((): CachedRecommendationRow[] => []),
      typeof this.repository.findDismissedTargetIds === 'function'
        ? this.repository.findDismissedTargetIds(userId, 'cv')
        : Promise.resolve(new Set<number>()),
    ]);

    const candidateRows = rows.filter(
      (r) =>
        !dismissed.has(r.targetDocumentId) &&
        safe(r.finalScore) >= MIN_RECOMMENDATION_SCORE,
    );
    if (candidateRows.length === 0) {
      return null;
    }

    const docs = await this.repository.findEligibleFreelancersByProfileIds(
      candidateRows.map((r) => r.targetDocumentId),
      { excludeUserId: userId, jobId },
    );
    const byId = new Map(docs.map((d) => [d.profileId, d] as const));

    let latestTs = 0;
    const items: RecommendedFreelancerResponseType['data'] = [];
    for (const row of candidateRows) {
      const doc = byId.get(row.targetDocumentId);
      if (!doc) continue;
      if (row.createdAt && row.createdAt.getTime() > latestTs) {
        latestTs = row.createdAt.getTime();
      }
      items.push({
        recommendationId: row.id,
        score: safe(row.finalScore),
        components: {
          semantic: safe(row.semanticScore),
          skills: safe(row.skillScore),
          experience: safe(row.experienceScore),
          budget: safe(row.budgetScore),
          preferences: safe(row.preferenceScore),
          keyword: null,
        },
        profileId: doc.profileId,
        userId: doc.userId,
        displayName: doc.displayName,
        avatarUrl: doc.avatarUrl,
        title: doc.title,
        skills: doc.skills.map((skill) => ({
          name: skill.name,
          proficiencyLevel: skill.proficiencyLevel,
        })),
      });
      if (items.length >= limit) break;
    }

    return {
      data: items,
      updatedAt: latestTs > 0 ? new Date(latestTs).toISOString() : null,
    };
  }

  private async rank<T>(input: {
    direction: 'jd2cv' | 'cv2jd';
    queryPayload: Record<string, unknown>;
    queryText: string;
    candidates: Array<{
      key: string;
      doc: T;
      payload: Record<string, unknown>;
      text: string;
    }>;
    topK: number;
  }): Promise<{
    embeddingModel: string;
    items: Array<{ doc: T; item: AiRecommendItem }>;
  }> {
    const texts = [
      input.queryText,
      ...input.candidates.map((candidate) => candidate.text),
    ];

    const { model, vectors } = await this.ai.embed(texts);
    const queryVector = vectors[0] ?? [];

    const candidates = input.candidates.map((candidate, index) => ({
      ...candidate.payload,
      id: candidate.key,
      semantic: this.ai.cosine(queryVector, vectors[index + 1] ?? []),
    }));

    const results = await this.ai.recommend({
      direction: input.direction,
      query: input.queryPayload,
      candidates,
      topK: input.topK,
    });

    const byKey = new Map(
      input.candidates.map((candidate) => [candidate.key, candidate.doc]),
    );

    const items = results.flatMap((item) => {
      const doc = byKey.get(item.id);
      return doc ? [{ doc, item }] : [];
    });

    return { embeddingModel: model, items };
  }

  /**
   * Fallback khi AI service tắt/lỗi: lấy lại điểm số đã tính và lưu gần nhất
   * trong bảng `Recommendation` để UI không bị rơi về 0%.
   */
  private async rankFromCache<T>(input: {
    requesterId: number;
    sourceType: 'CV' | 'JOB';
    sourceDocumentId: number;
    targetType: 'CV' | 'JOB';
    candidates: T[];
    getId: (doc: T) => number;
    limit: number;
  }) {
    const targetDocumentIds = input.candidates.map(input.getId);
    const cachedRows: CachedRecommendationRow[] =
      typeof this.repository.findLatestRecommendations === 'function'
        ? await this.repository
            .findLatestRecommendations({
              requesterId: input.requesterId,
              sourceType: input.sourceType,
              sourceDocumentId: input.sourceDocumentId,
              targetType: input.targetType,
              targetDocumentIds,
            })
            .catch((err) => {
              this.logger.warn('Failed to load cached recommendations', err);
              return [];
            })
        : [];

    const cachedByTarget = new Map(
      cachedRows.map((row) => [row.targetDocumentId, row] as const),
    );

    return input.candidates
      .map((doc, index) => {
        const cached = cachedByTarget.get(input.getId(doc));
        return {
          index,
          doc,
          recommendationId: cached?.id ?? null,
          score: cached ? safe(cached.finalScore) : 0,
          components: cached
            ? {
                semantic: safe(cached.semanticScore),
                skills: safe(cached.skillScore),
                experience: safe(cached.experienceScore),
                budget: safe(cached.budgetScore),
                preferences: safe(cached.preferenceScore),
                keyword: null,
              }
            : {
                semantic: 0,
                skills: 0,
                experience: 0,
                budget: 0,
                preferences: 0,
                keyword: null,
              },
        };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.index - b.index;
      })
      .slice(0, input.limit);
  }
}

const LOCAL_SKILL_ALIASES: Readonly<Record<string, string>> = {
  node: 'node.js',
  nodejs: 'node.js',
  javascript: 'js',
  typescript: 'ts',
  reactjs: 'react',
  'react.js': 'react',
  vuejs: 'vue',
  'vue.js': 'vue',
  nextjs: 'next.js',
  nestjs: 'nest',
  postgresql: 'postgres',
  golang: 'go',
  angularjs: 'angular',
  k8s: 'kubernetes',
  py: 'python',
  mongo: 'mongodb',
  tailwindcss: 'tailwind css',
  tailwind: 'tailwind css',
  'restful api': 'rest api',
  restful: 'rest api',
  cicd: 'ci/cd',
};

function normalizeOverlapSkill(name: string): string {
  const key = name.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
  return LOCAL_SKILL_ALIASES[key] ?? key;
}

function skillsOverlapMatch(a: string, b: string): boolean {
  const x = normalizeOverlapSkill(a);
  const y = normalizeOverlapSkill(b);
  if (x === y) return true;
  const ax = new Set(x.replace(/-/g, ' ').split(/\s+/).filter(Boolean));
  const bx = new Set(y.replace(/-/g, ' ').split(/\s+/).filter(Boolean));
  if ((ax.has('java') && bx.has('javascript')) || (ax.has('javascript') && bx.has('java'))) {
    return false;
  }
  if ((ax.has('c') && (bx.has('c++') || bx.has('c#'))) || ((ax.has('c++') || ax.has('c#')) && bx.has('c'))) {
    return false;
  }
  if ((ax.has('react') && bx.has('native')) || (bx.has('react') && ax.has('native'))) {
    return false;
  }
  if (ax.size > 0 && bx.size > 0) {
    const aSubB = [...ax].every((t) => bx.has(t));
    const bSubA = [...bx].every((t) => ax.has(t));
    if (aSubB || bSubA) return true;
  }
  return false;
}

function computeLocalSkillOverlap(
  job: JobDocument,
  cv: FreelancerDocument,
): { matchedSkills: string[]; missingSkills: string[] } {
  const cvNames: string[] = [];
  for (const s of cv.skills ?? []) {
    if (s.name?.trim()) cvNames.push(s.name.trim());
  }
  for (const proj of cv.portfolioItems ?? []) {
    for (const tech of proj.technologies ?? []) {
      if (tech?.trim()) cvNames.push(tech.trim());
    }
  }
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  const seen = new Set<string>();
  for (const raw of job.skills ?? []) {
    const name = raw?.trim();
    const key = name?.toLowerCase();
    if (!name || !key || seen.has(key)) continue;
    seen.add(key);
    if (cvNames.some((cvSkill) => skillsOverlapMatch(cvSkill, name))) {
      matchedSkills.push(name);
    } else {
      missingSkills.push(name);
    }
  }
  return { matchedSkills, missingSkills };
}

function parseEntityId(raw: string, prefix: 'cv' | 'jd'): number | null {
  const match = new RegExp(`^${prefix}_(\\d+)$`).exec(raw.trim());
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function safe(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function normalizeComponents(item: AiRecommendItem) {
  return {
    semantic: safe(item.components.semantic),
    skills: safe(item.components.skills),
    experience: safe(item.components.experience),
    budget: safe(item.components.budget),
    preferences: safe(item.components.preferences),
    keyword:
      typeof item.components.keyword === 'number'
        ? item.components.keyword
        : null,
  };
}
