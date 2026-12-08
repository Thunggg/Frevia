import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RoleName } from '@shared/types';

import {
  AiRecommendationService,
  AiServiceError,
} from '../../shared/services/ai-recommendation.service';
import { RecommendationIndexService } from './recommendation-index.service';

const ALLOWED_QUEUE_ACTIONS = new Set([
  'pause',
  'resume',
  'retry-failed',
  'cancel-pending',
]);

@Injectable()
export class AdminAiService {
  private bulkReindexInFlight = false;

  constructor(
    private readonly ai: AiRecommendationService,
    private readonly indexService: RecommendationIndexService,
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
        if (error.statusCode === 409) {
          throw new ConflictException({
            code: 'BULK_REINDEX_ALREADY_RUNNING',
            message: 'A bulk re-index batch is already in progress.',
          });
        }
        throw new ServiceUnavailableException({
          code: error.errorCode ?? 'AI_SERVICE_UNAVAILABLE',
          message:
            'Unable to reach the AI Matching service right now. Please try again later.',
        });
      }
      throw error;
    }
  }

  // UC-51.01: Bulk Re-indexing & AI Queue (BR-01: prevent concurrent bulk re-index)
  async triggerBulkReindex(roleName: string, version?: number) {
    this.assertAdmin(roleName);
    if (this.bulkReindexInFlight) {
      throw new ConflictException({
        code: 'BULK_REINDEX_ALREADY_RUNNING',
        message: 'A bulk re-index batch is already in progress.',
      });
    }
    this.bulkReindexInFlight = true;
    try {
      return await this.runAi(() =>
        this.indexService.enqueueBulkReindex(version),
      );
    } finally {
      this.bulkReindexInFlight = false;
    }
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
}
