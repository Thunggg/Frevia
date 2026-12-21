import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  FileInterceptor,
  FileFieldsInterceptor,
  AnyFilesInterceptor,
} from '@nestjs/platform-express';
import type {
  AddSocialLinkType,
  UpdateClientProfileType,
  UploadIdentityDocumentType,
  ChangePasswordType,
  UpdateGeneralProfileType,
} from '@shared/types';
import { ZodSerializerDto } from 'nestjs-zod';
import { IsPublic } from '../../shared/decorators/auth.decorator';
import { UserActive } from '../../shared/decorators/user-active.decorators';
import {
  AddSocialLinkDto,
  ClientProfileDetailDto,
  ClientDirectoryDto,
  ClientDirectoryQueryDto,
  FavoriteFreelancerListDto,
  FollowingFreelancerListDto,
  DiscoverFreelancerListDto,
  IdentityVerificationDocumentDto,
  IdentityVerificationStatusDto,
  SocialLinkDto,
  SocialLinkListDto,
  UpdateClientProfileDto,
  UploadIdentityDocumentDto,
  AvatarUploadResponseDto,
  ChangePasswordDto,
  GeneralProfileDto,
  UpdateGeneralProfileDto,
  ProfileRevisionSubmissionDto,
} from './account-profile.dto';
import { AccountProfileService } from './account-profile.service';
import { streamStoredFile } from '../../shared/utils/stream-stored-file';
import type { Response } from 'express';

@Controller('account-profile')
export class GeneralAccountProfileController {
  constructor(private readonly service: AccountProfileService) {}

  @Get()
  @ZodSerializerDto(GeneralProfileDto)
  get(@UserActive('userId') userId: number) {
    return this.service.getGeneralProfile(userId);
  }

  @Put()
  @ZodSerializerDto(ProfileRevisionSubmissionDto)
  update(
    @UserActive('userId') userId: number,
    @Body() body: UpdateGeneralProfileDto,
  ) {
    return this.service.updateGeneralProfile(
      userId,
      body as UpdateGeneralProfileType,
    );
  }

  @Put('password')
  changePassword(
    @UserActive('userId') userId: number,
    @Body() body: ChangePasswordDto,
  ) {
    return this.service.changePassword(userId, body as ChangePasswordType);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  @ZodSerializerDto(AvatarUploadResponseDto)
  uploadAvatar(
    @UserActive('userId') userId: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.uploadAvatar(userId, file);
  }

  @Get('avatar/:userId/file')
  @IsPublic()
  async getAvatarFile(
    @Param('userId', ParseIntPipe) userId: number,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.service.getAvatarFile(userId);
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${file.fileName.replace(/"/g, '')}"`,
    );
    response.setHeader('Content-Type', file.contentType);
    response.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    return streamStoredFile(file.absolutePath);
  }
}

@Controller('identity-verifications')
export class IdentityVerificationController {
  constructor(private readonly service: AccountProfileService) {}

  @Post('documents')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ZodSerializerDto(IdentityVerificationDocumentDto)
  upload(
    @UserActive('userId') userId: number,
    @Body() body: UploadIdentityDocumentDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const { documentType } = body as UploadIdentityDocumentType;
    return this.service.uploadIdentityDocument(userId, documentType, file);
  }

  /**
   * Xác minh CCCD bằng AI (IDVerification pipeline).
   * Multipart: documentType, front, back?, selfie, liveness[] (nhiều frame).
   */
  @Post('ai-check')
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: { fileSize: 10 * 1024 * 1024, files: 45 },
    }),
  )
  @ZodSerializerDto(IdentityVerificationDocumentDto)
  aiCheck(
    @UserActive('userId') userId: number,
    @Body() body: UploadIdentityDocumentDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    const { documentType } = body as UploadIdentityDocumentType;
    const pick = (fieldname: string) =>
      files?.find((file) => file.fieldname === fieldname);
    return this.service.submitIdentityAiCheck(userId, documentType, {
      front: pick('front'),
      back: pick('back'),
      selfie: pick('selfie'),
      liveness: (files ?? []).filter((file) => file.fieldname === 'liveness'),
    });
  }

  /** Proxy 1 khung webcam → AI /liveness/pose (poll thử thách người thật). */
  @Post('liveness-pose')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'reference', maxCount: 1 },
      ],
      { limits: { fileSize: 2 * 1024 * 1024 } },
    ),
  )
  livenessPose(
    @UserActive('userId') userId: number,
    @UploadedFiles()
    files?: {
      file?: Express.Multer.File[];
      reference?: Express.Multer.File[];
    },
  ) {
    return this.service.livenessPose(
      userId,
      files?.file?.[0],
      files?.reference?.[0],
    );
  }

  @Get('status')
  @ZodSerializerDto(IdentityVerificationStatusDto)
  getStatus(@UserActive('userId') userId: number) {
    return this.service.getIdentityStatus(userId);
  }

  @Get('documents/:id/file')
  async getFile(
    @UserActive('userId') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query('side') side: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.service.getIdentityDocumentFile(
      userId,
      id,
      side === 'back' ? 'back' : 'front',
    );
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${file.fileName.replace(/"/g, '')}"`,
    );
    response.setHeader('Content-Type', 'application/octet-stream');
    return streamStoredFile(file.absolutePath);
  }
}

@Controller('clients')
export class ClientProfileController {
  constructor(private readonly service: AccountProfileService) {}

  @Get()
  @IsPublic()
  @ZodSerializerDto(ClientDirectoryDto)
  list(@Query() query: ClientDirectoryQueryDto) {
    return this.service.findClients(query);
  }

  @Get(':userId')
  @IsPublic()
  @ZodSerializerDto(ClientProfileDetailDto)
  getDetail(@Param('userId', ParseIntPipe) userId: number) {
    return this.service.getClientProfile(userId);
  }

  @Put('me/profile')
  @ZodSerializerDto(ProfileRevisionSubmissionDto)
  update(
    @UserActive('userId') userId: number,
    @Body() body: UpdateClientProfileDto,
  ) {
    return this.service.updateClientProfile(
      userId,
      body as UpdateClientProfileType,
    );
  }
}

@Controller('social-links')
export class SocialLinkController {
  constructor(private readonly service: AccountProfileService) {}

  @Get()
  @ZodSerializerDto(SocialLinkListDto)
  getAll(@UserActive('userId') userId: number) {
    return this.service.getSocialLinks(userId);
  }

  @Post()
  @ZodSerializerDto(SocialLinkDto)
  add(@UserActive('userId') userId: number, @Body() body: AddSocialLinkDto) {
    return this.service.addSocialLink(userId, body as AddSocialLinkType);
  }

  @Delete(':id')
  remove(
    @UserActive('userId') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.deleteSocialLink(userId, id);
  }
}

@Controller('favorites/freelancers')
export class FavoriteFreelancerController {
  constructor(private readonly service: AccountProfileService) {}

  @Get()
  @ZodSerializerDto(FavoriteFreelancerListDto)
  getAll(@UserActive('userId') userId: number) {
    return this.service.getFavorites(userId);
  }

  @Post(':freelancerId')
  add(
    @UserActive('userId') userId: number,
    @Param('freelancerId', ParseIntPipe) freelancerId: number,
  ) {
    return this.service.addFavorite(userId, freelancerId);
  }

  @Delete(':freelancerId')
  remove(
    @UserActive('userId') userId: number,
    @Param('freelancerId', ParseIntPipe) freelancerId: number,
  ) {
    return this.service.removeFavorite(userId, freelancerId);
  }
}

@Controller('following/freelancers')
export class FollowingFreelancerController {
  constructor(private readonly service: AccountProfileService) {}

  @Get('discover')
  @ZodSerializerDto(DiscoverFreelancerListDto)
  discover(@UserActive('userId') userId: number) {
    return this.service.discoverFreelancers(userId);
  }

  @Get()
  @ZodSerializerDto(FollowingFreelancerListDto)
  getFollowing(@UserActive('userId') userId: number) {
    return this.service.getFollowing(userId);
  }

  @Post(':freelancerId')
  followFreelancer(
    @UserActive('userId') userId: number,
    @Param('freelancerId', ParseIntPipe) freelancerId: number,
  ) {
    return this.service.followFreelancer(userId, freelancerId);
  }

  @Delete(':freelancerId')
  unfollowFreelancer(
    @UserActive('userId') userId: number,
    @Param('freelancerId', ParseIntPipe) freelancerId: number,
  ) {
    return this.service.unfollowFreelancer(userId, freelancerId);
  }
}
