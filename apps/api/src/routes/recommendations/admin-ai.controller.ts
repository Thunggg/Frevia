import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
} from '@nestjs/common';

import { UserActive } from '../../shared/decorators/user-active.decorators';
import { AdminAiService } from './admin-ai.service';

// Admin AI Feature Controls (UC-51.01)
@Controller('admin/ai')
export class AdminAiController {
  constructor(private readonly service: AdminAiService) {}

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
}
