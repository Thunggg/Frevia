import { Injectable } from '@nestjs/common';

import {
  AiIndexDocument,
  AiIndexReference,
  AiRecommendationService,
} from '../../shared/services/ai-recommendation.service';
import { buildCvPayload, buildJobPayload } from './recommendation.payload';
import {
  FreelancerDocument,
  JobDocument,
  RecommendationRepository,
} from './recommendation.repo';

// AI `/internal/index` chấp nhận tối đa 500 tài liệu/request.
const MAX_BATCH = 500;

export const cvDocumentId = (profileId: number): string => `cv_${profileId}`;
export const jobDocumentId = (jobId: number): string => `jd_${jobId}`;

/**
 * "Engine" đồng bộ index Chroma của AI service với dữ liệu Postgres (H26).
 *
 * Các phương thức `sync*`/`remove*` **ném lỗi** khi AI service không sẵn sàng;
 * `EmbeddingOutboxService` chịu trách nhiệm bọc retry qua bảng outbox. `rebuild()`
 * dùng cho endpoint vận hành cũng ném lỗi để caller trả về 503.
 */
@Injectable()
export class RecommendationIndexService {
  constructor(
    private readonly repository: RecommendationRepository,
    private readonly ai: AiRecommendationService,
  ) {}

  private async listAllOpenJobs(): Promise<JobDocument[]> {
    const all: JobDocument[] = [];
    for (let offset = 0; ; offset += MAX_BATCH) {
      const page = await this.repository.listOpenJobs({
        limit: MAX_BATCH,
        ...(offset > 0 ? { offset } : {}),
      });
      all.push(...page);
      if (page.length < MAX_BATCH) break;
    }
    return all;
  }

  private async listAllFreelancers(): Promise<FreelancerDocument[]> {
    const all: FreelancerDocument[] = [];
    for (let offset = 0; ; offset += MAX_BATCH) {
      const page = await this.repository.listFreelancers({
        limit: MAX_BATCH,
        ...(offset > 0 ? { offset } : {}),
      });
      all.push(...page);
      if (page.length < MAX_BATCH) break;
    }
    return all;
  }

  /** Upsert job nếu còn OPEN; ngược lại gỡ khỏi index. Trả về `true` khi đã upsert. */
  async syncJob(jobId: number): Promise<boolean> {
    const job = await this.repository.findJobById(jobId);
    if (!job || job.status !== 'OPEN') {
      await this.removeJob(jobId);
      return false;
    }

    await this.ai.indexDocuments([
      {
        id: jobDocumentId(job.id),
        type: 'jd',
        owner_id: String(job.clientId),
        visibility: 'public',
        ...buildJobPayload(job),
      },
    ]);
    return true;
  }

  /** Upsert hồ sơ freelancer; hồ sơ không còn tồn tại sẽ bị gỡ khỏi index. */
  async syncCv(profileId: number): Promise<boolean> {
    const cv = await this.repository.findFreelancerByProfileId(profileId);
    if (!cv) {
      await this.removeCv(profileId);
      return false;
    }

    await this.ai.indexDocuments([
      {
        id: cvDocumentId(cv.profileId),
        type: 'cv',
        owner_id: String(cv.userId),
        visibility: 'public',
        ...buildCvPayload(cv),
      },
    ]);
    return true;
  }

  async removeJob(jobId: number): Promise<void> {
    await this.ai.deleteDocuments([{ id: jobDocumentId(jobId), type: 'jd' }]);
  }

  async removeCv(profileId: number): Promise<void> {
    await this.ai.deleteDocuments([
      { id: cvDocumentId(profileId), type: 'cv' },
    ]);
  }

  /**
   * Đồng bộ hàng loạt nhiều sự kiện outbox trong 1 lần gọi AI `/internal/index` & `/internal/index/delete`.
   * Giảm số lượng HTTP round-trip và tận dụng batch encoding của BGE-M3 khi nhiều user đăng job cùng lúc.
   */
  async syncBatch(
    events: Array<{
      eventType: 'UPSERT' | 'DELETE';
      documentType: 'JOB' | 'CV';
      documentId: number;
    }>,
  ): Promise<void> {
    if (events.length === 0) return;

    // Deduplicate theo (documentType, documentId) — giữ sự kiện mới nhất trong batch
    const latestByKey = new Map<
      string,
      {
        eventType: 'UPSERT' | 'DELETE';
        documentType: 'JOB' | 'CV';
        documentId: number;
      }
    >();
    for (const ev of events) {
      latestByKey.set(`${ev.documentType}:${ev.documentId}`, ev);
    }

    const upsertJobIds: number[] = [];
    const upsertCvIds: number[] = [];
    const toDelete: AiIndexReference[] = [];

    for (const ev of latestByKey.values()) {
      if (ev.documentType === 'JOB') {
        if (ev.eventType === 'DELETE') {
          toDelete.push({ id: jobDocumentId(ev.documentId), type: 'jd' });
        } else {
          upsertJobIds.push(ev.documentId);
        }
      } else {
        if (ev.eventType === 'DELETE') {
          toDelete.push({ id: cvDocumentId(ev.documentId), type: 'cv' });
        } else {
          upsertCvIds.push(ev.documentId);
        }
      }
    }

    const [openJobs, validCvs] = await Promise.all([
      upsertJobIds.length > 0
        ? this.repository.findJobsByIds(upsertJobIds)
        : Promise.resolve([]),
      upsertCvIds.length > 0
        ? this.repository.findFreelancersByProfileIds(upsertCvIds)
        : Promise.resolve([]),
    ]);

    const openJobMap = new Map(openJobs.map((j) => [j.id, j] as const));
    const validCvMap = new Map(validCvs.map((c) => [c.profileId, c] as const));
    const toUpsert: AiIndexDocument[] = [];

    for (const jobId of upsertJobIds) {
      const job = openJobMap.get(jobId);
      if (job && job.status === 'OPEN') {
        toUpsert.push({
          id: jobDocumentId(job.id),
          type: 'jd',
          owner_id: String(job.clientId),
          visibility: 'public',
          ...buildJobPayload(job),
        });
      } else {
        toDelete.push({ id: jobDocumentId(jobId), type: 'jd' });
      }
    }

    for (const profileId of upsertCvIds) {
      const cv = validCvMap.get(profileId);
      if (cv) {
        toUpsert.push({
          id: cvDocumentId(cv.profileId),
          type: 'cv',
          owner_id: String(cv.userId),
          visibility: 'public',
          ...buildCvPayload(cv),
        });
      } else {
        toDelete.push({ id: cvDocumentId(profileId), type: 'cv' });
      }
    }

    if (toUpsert.length > 0) {
      for (let start = 0; start < toUpsert.length; start += MAX_BATCH) {
        await this.ai.indexDocuments(toUpsert.slice(start, start + MAX_BATCH));
      }
    }

    if (toDelete.length > 0) {
      await this.ai.deleteDocuments(toDelete);
    }
  }

  /** UC-51.04: Enqueue auto-index job into PostgreSQL ai.processing_jobs */
  async enqueueJobIndex(jobId: number, version = 1): Promise<boolean> {
    const job = await this.repository.findJobById(jobId);
    if (!job || job.status !== 'OPEN') {
      await this.removeJob(jobId);
      return false;
    }
    await this.ai.enqueuePayloadJob({
      documentType: 'jd',
      documentId: jobDocumentId(job.id),
      version,
      ownerId: String(job.clientId),
      visibility: 'public',
      title: job.title,
      payload: buildJobPayload(job),
      jobType: 'index_doc',
    });
    return true;
  }

  /** UC-51.04: Enqueue freelancer CV/profile auto-index job into PostgreSQL ai.processing_jobs */
  async enqueueCvIndex(profileId: number, version = 1): Promise<boolean> {
    const cv = await this.repository.findFreelancerByProfileId(profileId);
    if (!cv) {
      await this.removeCv(profileId);
      return false;
    }
    await this.ai.enqueuePayloadJob({
      documentType: 'cv',
      documentId: cvDocumentId(cv.profileId),
      version,
      ownerId: String(cv.userId),
      visibility: 'public',
      title: cv.title ?? undefined,
      payload: buildCvPayload(cv),
      jobType: 'index_doc',
    });
    return true;
  }

  /** Nạp lại toàn bộ job OPEN + hồ sơ freelancer vào pgvector (hoặc hàng đợi bulk reindex). */
  async rebuild(): Promise<{ indexed: number }> {
    const jobs = await this.listAllOpenJobs();
    const cvs = await this.listAllFreelancers();

    const documents: AiIndexDocument[] = [
      ...jobs.map((job) => ({
        id: jobDocumentId(job.id),
        type: 'jd' as const,
        owner_id: String(job.clientId),
        visibility: 'public',
        ...buildJobPayload(job),
      })),
      ...cvs.map((cv) => ({
        id: cvDocumentId(cv.profileId),
        type: 'cv' as const,
        owner_id: String(cv.userId),
        visibility: 'public',
        ...buildCvPayload(cv),
      })),
    ];

    if (documents.length === 0) {
      return { indexed: 0 };
    }

    let indexed = 0;
    for (let start = 0; start < documents.length; start += MAX_BATCH) {
      const batch = documents.slice(start, start + MAX_BATCH);
      const result = await this.ai.indexDocuments(batch);
      indexed += result.indexed;
    }

    return { indexed };
  }
}
