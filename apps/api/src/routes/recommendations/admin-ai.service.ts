import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RoleName } from '@shared/types';

import {
  AiRecommendationService,
  AiServiceError,
} from '../../shared/services/ai-recommendation.service';
import { buildCvPayload, buildJobPayload } from './recommendation.payload';
import { RecommendationRepository } from './recommendation.repo';
import { RecommendationIndexService } from './recommendation-index.service';

const ALLOWED_QUEUE_ACTIONS = new Set([
  'pause',
  'resume',
  'retry-failed',
  'cancel-pending',
]);

@Injectable()
export class AdminAiService {
  constructor(
    private readonly ai: AiRecommendationService,
    private readonly indexService: RecommendationIndexService,
    private readonly repository: RecommendationRepository,
  ) {}

  private assertAdmin(roleName: string): void {
    if (roleName !== RoleName.ADMIN) {
      throw new ForbiddenException('Admin access required for AI management.');
    }
  }

  private async runAi<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof AiServiceError) {
        throw new ServiceUnavailableException({
          code: error.errorCode ?? 'AI_SERVICE_UNAVAILABLE',
          message:
            'Không thể kết nối tới dịch vụ AI Matching (FREVIA_AI_MATCHING_URL). Vui lòng kiểm tra server AI.',
        });
      }
      throw error;
    }
  }

  // UC-51.01: Bulk Re-indexing & AI Queue
  async triggerBulkReindex(roleName: string, version?: number) {
    this.assertAdmin(roleName);
    return this.runAi(() => this.indexService.enqueueBulkReindex(version));
  }

  async getQueueOverview(roleName: string, status?: string, limit = 50) {
    this.assertAdmin(roleName);
    return this.runAi(() => this.ai.getQueueOverview(status, limit));
  }

  async controlQueue(roleName: string, action: string) {
    this.assertAdmin(roleName);
    if (!ALLOWED_QUEUE_ACTIONS.has(action)) {
      throw new BadRequestException(
        `Invalid queue action "${action}". Allowed: pause, resume, retry-failed, cancel-pending.`,
      );
    }
    return this.runAi(() =>
      this.ai.controlQueue(
        action as 'pause' | 'resume' | 'retry-failed' | 'cancel-pending',
      ),
    );
  }

  async debugMatchScore(
    roleName: string,
    input: { jobId: number; profileId: number; direction?: 'jd2cv' | 'cv2jd' },
  ) {
    this.assertAdmin(roleName);
    const [job, cv] = await Promise.all([
      this.repository.findJobById(input.jobId),
      this.repository.findFreelancerByProfileId(input.profileId),
    ]);
    if (!job || !cv) {
      throw new NotFoundException('Job or FreelancerProfile not found.');
    }
    const direction = input.direction ?? 'cv2jd';
    const jobPayload = { id: `jd_${job.id}`, ...buildJobPayload(job) };
    const cvPayload = { id: `cv_${cv.profileId}`, ...buildCvPayload(cv) };

    return this.runAi(() =>
      this.ai.debugScore({
        direction,
        query: direction === 'cv2jd' ? cvPayload : jobPayload,
        candidate: direction === 'cv2jd' ? jobPayload : cvPayload,
      }),
    );
  }

  // UC-51.02: Toggle AI Feature Kill Switch & Clear Cache
  async listFeatureFlags(roleName: string) {
    this.assertAdmin(roleName);
    return this.runAi(() => this.ai.listFeatureFlags());
  }

  async updateFeatureFlag(
    roleName: string,
    adminUserId: number,
    featureKey: string,
    input: { isEnabled: boolean; reason?: string },
  ) {
    this.assertAdmin(roleName);
    return this.runAi(() =>
      this.ai.updateFeatureFlag(featureKey, {
        isEnabled: input.isEnabled,
        reason: input.reason,
        updatedBy: adminUserId,
      }),
    );
  }

  async clearCache(
    roleName: string,
    scope: 'all' | 'explanations' | 'recommendations' = 'all',
  ) {
    this.assertAdmin(roleName);
    return this.runAi(() => this.ai.clearAiCache(scope));
  }

  // UC-51.03: View AI Usage & Error Logs
  async getUsageSummary(roleName: string, days = 1) {
    this.assertAdmin(roleName);
    return this.runAi(() => this.ai.getUsageSummary(days));
  }

  async getErrorLogs(roleName: string, limit = 50, featureKey?: string) {
    this.assertAdmin(roleName);
    return this.runAi(() => this.ai.getErrorLogs(limit, featureKey));
  }
}
