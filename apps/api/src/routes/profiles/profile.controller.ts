import { CvNotFoundException } from './profile.error';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  Put,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type {
  AddFreelancerSkillType,
  CvAnalysisConfirmType,
  UpdateFreelancerProfileType,
} from '@shared/types';
import { ZodSerializerDto } from 'nestjs-zod';
import { IsPublic } from '../../shared/decorators/auth.decorator';
import { UserActive } from '../../shared/decorators/user-active.decorators';
import { ProfileService } from './profile.service';
import {
  UpdateFreelancerProfileDto,
  FreelancerProfileDetailDto,
  AddFreelancerSkillDto,
  AddFreelancerSkillResponseDto,
  CvUploadResponseDto,
  CvAnalyzeResponseDto,
  CvAnalysisDraftDto,
  CvAnalysisConfirmDto,
  CvAnalysisConfirmResultDto,
  CvAnalysisDiscardResultDto,
  ProfileRevisionSubmissionDto,
} from './profile.dto';
import { UseInterceptors } from '@nestjs/common';
import { existsSync } from 'fs';
import { streamStoredFile } from '../../shared/utils/stream-stored-file';
import type { Response } from 'express';

@Controller('profiles')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get(':id')
  @IsPublic()
  @ZodSerializerDto(FreelancerProfileDetailDto)
  async viewProfile(
    @Param('id', ParseIntPipe) id: number,
    @Query('by') by?: string,
  ) {
    return this.profileService.viewProfile(
      id,
      by === 'user' ? 'user' : undefined,
    );
  }

  @Put(':id')
  @ZodSerializerDto(ProfileRevisionSubmissionDto)
  async updateProfile(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
    @Body() body: UpdateFreelancerProfileDto,
  ) {
    return this.profileService.updateProfile(
      id,
      currentUserId,
      body as UpdateFreelancerProfileType,
    );
  }

  @Post(':id/cv')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ZodSerializerDto(CvUploadResponseDto)
  uploadCv(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.profileService.uploadCv(id, currentUserId, file);
  }

  @Get(':id/cv/file')
  async getCvFile(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
    @Res({ passthrough: true }) response: Response,
    @Query('format') format?: string,
    @Query('disposition') disposition?: string,
  ) {
    const file = await this.profileService.getCvFile(id, currentUserId);
    const safeFileName = file.fileName.replace(/["\r\n]/g, '') || 'cv.pdf';
    const asciiFileName =
      safeFileName.replace(/[^\x20-\x7E]/g, '_') || 'cv.pdf';
    const dispositionType = disposition === 'inline' ? 'inline' : 'attachment';
    const contentDisposition = `${dispositionType}; filename="${asciiFileName}"; filename*=UTF-8''${encodeURIComponent(safeFileName)}`;

    response.setHeader('Cache-Control', 'no-store, private');
    if (format === 'json') {
      return {
        url: file.remoteUrl ?? `/api/backend/profiles/${id}/cv/file`,
        fileName: file.fileName,
        expiresAt: file.expiresAt ?? null,
        expiresInSeconds: file.expiresInSeconds ?? null,
      };
    }
    if (file.remoteUrl) {
      // Stream through backend for inline viewing (forces Content-Type: application/pdf
      // and Content-Disposition: inline so browsers open the PDF viewer instead of forcing download)
      if (disposition === 'inline') {
        const upstream = await fetch(file.remoteUrl);
        if (!upstream.ok) {
          throw CvNotFoundException();
        }
        const buffer = Buffer.from(await upstream.arrayBuffer());
        response.setHeader('Content-Type', 'application/pdf');
        response.setHeader('Content-Disposition', contentDisposition);
        response.setHeader('Content-Length', buffer.length.toString());
        return new StreamableFile(buffer);
      }
      response.redirect(file.remoteUrl);
      return;
    }
    if (!file.absolutePath || !existsSync(file.absolutePath)) {
      throw CvNotFoundException();
    }
    response.setHeader('Content-Disposition', contentDisposition);
    response.setHeader('Content-Type', 'application/pdf');
    return streamStoredFile(file.absolutePath);
  }

  @Post(':id/cv/analyze')
  analyzeCv(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
    @Query('mode') mode?: string,
  ) {
    if (mode === 'async') {
      return this.profileService.enqueueAnalyzeCv(id, currentUserId);
    }
    return this.profileService.analyzeCv(id, currentUserId);
  }

  @Get(':id/cv/analyze/active')
  getActiveCvParseJob(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
  ) {
    return this.profileService.getActiveCvParseJob(id, currentUserId);
  }

  @Get(':id/cv/analysis')
  @ZodSerializerDto(CvAnalysisDraftDto)
  getCvAnalysis(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
    @Query('jobId') jobId?: string,
  ) {
    return this.profileService.getCvAnalysis(id, currentUserId, jobId);
  }

  @Post(':id/cv/analysis/:analysisId/confirm')
  @ZodSerializerDto(CvAnalysisConfirmResultDto)
  confirmCvAnalysis(
    @Param('id', ParseIntPipe) id: number,
    @Param('analysisId', ParseIntPipe) analysisId: number,
    @UserActive('userId') currentUserId: number,
    @Body() body: CvAnalysisConfirmDto,
  ) {
    return this.profileService.confirmCvAnalysis(
      id,
      currentUserId,
      analysisId,
      body as CvAnalysisConfirmType,
    );
  }

  @Post(':id/cv/analysis/:analysisId/discard')
  @ZodSerializerDto(CvAnalysisDiscardResultDto)
  discardCvAnalysis(
    @Param('id', ParseIntPipe) id: number,
    @Param('analysisId', ParseIntPipe) analysisId: number,
    @UserActive('userId') currentUserId: number,
  ) {
    return this.profileService.discardCvAnalysis(id, currentUserId, analysisId);
  }

  @Delete(':id/cv')
  deleteCv(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
  ) {
    return this.profileService.deleteCv(id, currentUserId);
  }

  @Get(':id/skills')
  @IsPublic()
  async getSkills(@Param('id', ParseIntPipe) id: number) {
    return this.profileService.getSkills(id);
  }

  @Get('skills/suggestions')
  async searchSkillSuggestions(@Query('search') search?: string) {
    return this.profileService.searchSkillSuggestions(search);
  }

  @Post(':id/skills')
  @ZodSerializerDto(AddFreelancerSkillResponseDto)
  async addSkill(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
    @Body() body: AddFreelancerSkillDto,
  ) {
    return this.profileService.addSkill(
      id,
      currentUserId,
      body as AddFreelancerSkillType,
    );
  }

  @Delete('skills/:id')
  async deleteSkill(
    @Param('id', ParseIntPipe) id: number,
    @UserActive('userId') currentUserId: number,
  ) {
    return this.profileService.deleteSkill(id, currentUserId);
  }
}
