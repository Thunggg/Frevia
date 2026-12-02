import { Injectable, Logger } from '@nestjs/common';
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

@Injectable()
export class RecommendationService {
  private readonly logger = new Logger(RecommendationService.name);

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

    try {
      // Stage 1 + 2 via pgvector (HNSW + live hard filters + dismissals) when indexed
      let rankedItems: Array<{ doc: JobDocument; item: AiRecommendItem }> = [];
      let embeddingModel = DEFAULT_EMBED_MODEL;

      if (typeof this.repository.findJobsByIds === 'function') {
        const pgResults = await this.ai.recommend({
          direction: 'cv2jd',
          query: { id: `cv_${cv.profileId}`, ...buildCvPayload(cv) },
          topK: query.limit,
          poolSize: PGVECTOR_POOL_SIZE,
          ownerId: String(userId),
          requesterUserId: userId,
          applyColdStartBoost: true,
        });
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

      // Cold-start / unindexed fallback: query open jobs from PG and run stateless hybrid rank
      if (rankedItems.length === 0) {
        const jobs = await this.repository.listOpenJobs({
          excludeClientId: userId,
          excludeAppliedByUserId: userId,
          limit: FALLBACK_CANDIDATES,
          skillNames: cv.skills.map((s) => s.name),
        });
        if (jobs.length === 0) {
          return { data: [] };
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

      if (rankedItems.length === 0) {
        return { data: [] };
      }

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
      };
    } catch (error) {
      this.logger.warn(
        `Failed to rank jobs via AI service for user ${userId}, falling back to cached/latest jobs (Graceful Degradation): ${
          error instanceof Error ? error.message : error
        }`,
      );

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

    try {
      let rankedItems: Array<{ doc: FreelancerDocument; item: AiRecommendItem }> =
        [];
      let embeddingModel = DEFAULT_EMBED_MODEL;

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
          applyColdStartBoost: true,
        });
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

      if (rankedItems.length === 0) {
        const freelancers = await this.repository.listFreelancers({
          excludeUserId: userId,
          requireKyc: true,
          excludeBusy: true,
          limit: FALLBACK_CANDIDATES,
          skillNames: job.skills,
        });
        if (freelancers.length === 0) {
          return { data: [] };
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

      if (rankedItems.length === 0) {
        return { data: [] };
      }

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
      };
    } catch (error) {
      this.logger.warn(
        `Failed to rank freelancers via AI service for user ${userId}, falling back to cached/skill list (Graceful Degradation): ${
          error instanceof Error ? error.message : error
        }`,
      );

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
      };
    }
  }

  async getExplanation(userId: number, recommendationId: number) {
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
