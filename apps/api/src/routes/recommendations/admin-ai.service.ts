import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RoleName } from '@shared/types';

import {
  AiRecommendationService,
  AiServiceError,
} from '../../shared/services/ai-recommendation.service';

@Injectable()
export class AdminAiService {
  constructor(private readonly ai: AiRecommendationService) {}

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
            'Unable to reach the AI Matching service right now. Please try again later.',
        });
      }
      throw error;
    }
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
