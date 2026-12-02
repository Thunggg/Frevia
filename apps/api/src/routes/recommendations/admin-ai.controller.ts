import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { UserActive } from '../../shared/decorators/user-active.decorators';
import { AdminAiService } from './admin-ai.service';

// Admin AI Matching Management (UC-51.01, UC-51.02, UC-51.03)
@Controller('admin/ai')
export class AdminAiController {
  constructor(private readonly service: AdminAiService) {}

  @Post('reindex')
  triggerBulkReindex(
    @UserActive('roleName') roleName: string,
    @Body() body?: { version?: number },
  ) {
    return this.service.triggerBulkReindex(roleName, body?.version);
  }

  @Get('queue')
  getQueueOverview(
    @UserActive('roleName') roleName: string,
    @Query('status') status?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const limit = limitRaw ? Math.min(200, Math.max(1, Number(limitRaw) || 50)) : 50;
    return this.service.getQueueOverview(roleName, status, limit);
  }

  @Post('queue/:action')
  controlQueue(
    @UserActive('roleName') roleName: string,
    @Param('action') action: string,
  ) {
    return this.service.controlQueue(roleName, action);
  }

  @Post('debug-score')
  debugScore(
    @UserActive('roleName') roleName: string,
    @Body()
    body: { jobId?: number; profileId?: number; direction?: 'jd2cv' | 'cv2jd' },
  ) {
    if (
      typeof body.jobId !== 'number' ||
      typeof body.profileId !== 'number' ||
      body.jobId <= 0 ||
      body.profileId <= 0
    ) {
      throw new BadRequestException(
        'jobId and profileId must be positive numbers.',
      );
    }
    return this.service.debugMatchScore(roleName, {
      jobId: body.jobId,
      profileId: body.profileId,
      direction: body.direction,
    });
  }

  @Get('feature-flags')
  listFeatureFlags(@UserActive('roleName') roleName: string) {
    return this.service.listFeatureFlags(roleName);
  }

  @Patch('feature-flags/:featureKey')
  updateFeatureFlag(
    @UserActive('roleName') roleName: string,
    @UserActive('userId') userId: number,
    @Param('featureKey') featureKey: string,
    @Body() body: { isEnabled?: boolean; reason?: string },
  ) {
    if (typeof body.isEnabled !== 'boolean') {
      throw new BadRequestException('isEnabled (boolean) is required.');
    }
    return this.service.updateFeatureFlag(roleName, userId, featureKey, {
      isEnabled: body.isEnabled,
      reason: body.reason,
    });
  }

  @Post('cache/clear')
  clearCache(
    @UserActive('roleName') roleName: string,
    @Body() body?: { scope?: 'all' | 'explanations' | 'recommendations' },
  ) {
    const scope = body?.scope ?? 'all';
    if (!['all', 'explanations', 'recommendations'].includes(scope)) {
      throw new BadRequestException(
        'scope must be "all", "explanations", or "recommendations".',
      );
    }
    return this.service.clearCache(roleName, scope);
  }

  @Get('usage-summary')
  getUsageSummary(
    @UserActive('roleName') roleName: string,
    @Query('days') daysRaw?: string,
  ) {
    const days = daysRaw ? Math.min(90, Math.max(1, Number(daysRaw) || 1)) : 1;
    return this.service.getUsageSummary(roleName, days);
  }

  @Get('error-logs')
  getErrorLogs(
    @UserActive('roleName') roleName: string,
    @Query('limit') limitRaw?: string,
    @Query('featureKey') featureKey?: string,
  ) {
    const limit = limitRaw ? Math.min(200, Math.max(1, Number(limitRaw) || 50)) : 50;
    return this.service.getErrorLogs(roleName, limit, featureKey);
  }
}
