import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodSerializerDto } from 'nestjs-zod';

import { UserActive } from '../../shared/decorators/user-active.decorators';
import { EmbeddingOutboxService } from './embedding-outbox.service';
import {
  RecommendationExplanationDto,
  RecommendationOutboxProcessResponseDto,
  RecommendationReindexResponseDto,
  RecommendedFreelancerResponseDto,
  RecommendedJobResponseDto,
  ViewRecommendedFreelancersQueryDto,
  ViewRecommendedJobsQueryDto,
} from './recommendation.dto';
import { RecommendationIndexService } from './recommendation-index.service';
import {
  FailedToProcessOutboxException,
  FailedToReindexException,
} from './recommendation.error';
import { RecommendationService } from './recommendation.service';

@Controller('recommendations')
export class RecommendationController {
  constructor(
    private readonly recommendationService: RecommendationService,
    private readonly recommendationIndexService: RecommendationIndexService,
    private readonly embeddingOutboxService: EmbeddingOutboxService,
  ) {}

  @Get('jobs')
  @ZodSerializerDto(RecommendedJobResponseDto)
  getRecommendedJobs(
    @UserActive('userId') userId: number,
    @UserActive('roleName') roleName: string,
    @Query() query: ViewRecommendedJobsQueryDto,
  ) {
    return this.recommendationService.getRecommendedJobs(
      userId,
      roleName,
      query,
    );
  }

  @Get('freelancers')
  @ZodSerializerDto(RecommendedFreelancerResponseDto)
  getRecommendedFreelancers(
    @UserActive('userId') userId: number,
    @UserActive('roleName') roleName: string,
    @Query() query: ViewRecommendedFreelancersQueryDto,
  ) {
    return this.recommendationService.getRecommendedFreelancers(
      userId,
      roleName,
      query,
    );
  }

  @Get(':id/explanation')
  @ZodSerializerDto(RecommendationExplanationDto)
  getExplanation(
    @UserActive('userId') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query('locale') locale?: string,
  ) {
    return this.recommendationService.getExplanation(userId, id, locale);
  }

  @Get(':id/explanation/stream')
  streamExplanation(
    @UserActive('userId') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
    @Query('locale') locale?: string,
  ) {
    return this.recommendationService.proxyExplanationStream(
      userId,
      id,
      res,
      locale,
    );
  }

  @Post('jobs/refresh')
  refreshBestMatches(
    @UserActive('userId') userId: number,
    @UserActive('roleName') roleName: string,
  ) {
    return this.recommendationService.refreshBestMatches(userId, roleName);
  }

  @Post('freelancers/refresh')
  refreshRecommendedFreelancers(
    @UserActive('userId') userId: number,
    @UserActive('roleName') roleName: string,
    @Body('jobId', ParseIntPipe) jobId: number,
  ) {
    return this.recommendationService.refreshRecommendedFreelancers(
      userId,
      roleName,
      jobId,
    );
  }

  @Get('progress/:jobId')
  getMatchingProgress(@Param('jobId') jobId: string) {
    return this.recommendationService.getJobProgress(jobId);
  }

  @Get('progress/:jobId/stream')
  streamMatchingProgress(
    @Param('jobId') jobId: string,
    @Res() res: Response,
  ) {
    return this.recommendationService.proxyJobProgressStream(jobId, res);
  }

  @Post('progress/:jobId/cancel')
  cancelMatchingProgress(@Param('jobId') jobId: string) {
    return this.recommendationService.cancelJobProgress(jobId);
  }

  @Post('progress/:jobId/retry')
  retryMatchingProgress(@Param('jobId') jobId: string) {
    return this.recommendationService.retryJobProgress(jobId);
  }

  @Post('dismiss')
  dismissRecommendation(
    @UserActive('userId') userId: number,
    @Body()
    body: {
      targetType?: 'cv' | 'jd';
      targetId?: number;
      reason?: string;
    },
  ) {
    if (
      (body.targetType !== 'cv' && body.targetType !== 'jd') ||
      typeof body.targetId !== 'number' ||
      !Number.isInteger(body.targetId) ||
      body.targetId <= 0
    ) {
      throw new BadRequestException(
        'targetType must be "cv" or "jd" and targetId must be a positive integer.',
      );
    }
    return this.recommendationService.dismissMatch(userId, {
      targetType: body.targetType,
      targetId: body.targetId,
      reason: body.reason,
    });
  }

  @Post('reindex')
  @ZodSerializerDto(RecommendationReindexResponseDto)
  async reindex() {
    try {
      return await this.recommendationIndexService.rebuild();
    } catch {
      throw FailedToReindexException();
    }
  }

  @Post('outbox/process')
  @ZodSerializerDto(RecommendationOutboxProcessResponseDto)
  async processOutbox() {
    try {
      return await this.embeddingOutboxService.processPending();
    } catch {
      throw FailedToProcessOutboxException();
    }
  }
}
