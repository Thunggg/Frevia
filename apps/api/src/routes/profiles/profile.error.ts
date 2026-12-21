import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ProfileMessage } from '@shared/types';

export const FreelancerProfileNotFoundException = () =>
  new NotFoundException([
    { message: ProfileMessage.PROFILE_NOT_FOUND, path: 'id' },
  ]);

export const FreelancerSkillNotFoundException = () =>
  new NotFoundException([
    { message: ProfileMessage.SKILL_NOT_FOUND, path: 'skillId' },
  ]);

export const FreelancerSkillDuplicateException = () =>
  new BadRequestException([
    { message: ProfileMessage.DUPLICATE_SKILL, path: 'skillName' },
  ]);

export const CatalogSkillNotFoundException = (unknownSkills?: string[]) =>
  new BadRequestException([
    {
      message:
        unknownSkills && unknownSkills.length > 0
          ? `Skill not found in the platform catalog: ${unknownSkills.join(', ')}. Please choose a skill from the suggested list.`
          : 'Skill not found in the platform catalog. Please choose a skill from the suggested list.',
      path: 'skillName',
    },
  ]);

export const ProfileForbiddenException = () =>
  new ForbiddenException([
    { message: ProfileMessage.PROFILE_FORBIDDEN, path: 'userId' },
  ]);

export const SkillForbiddenException = () =>
  new ForbiddenException([
    { message: ProfileMessage.SKILL_DELETE_FORBIDDEN, path: 'userId' },
  ]);

export const CvFileRequiredException = () =>
  new BadRequestException([
    { message: 'Please select a CV file.', path: 'file' },
  ]);

export const CvFileTypeException = () =>
  new BadRequestException([
    { message: 'Only PDF CV files are accepted.', path: 'file' },
  ]);

export const CvFileTooLargeException = () =>
  new BadRequestException([
    { message: 'The CV must be 10 MB or smaller.', path: 'file' },
  ]);

export const CvFileInvalidException = () =>
  new BadRequestException([
    { message: 'The selected file is not a valid PDF.', path: 'file' },
  ]);

export const CvNotFoundException = () =>
  new NotFoundException([{ message: 'CV not found.', path: 'cv' }]);

export const CvTextEmptyException = (detail?: string) =>
  new UnprocessableEntityException([
    {
      message:
        detail ||
        'Không thể trích xuất văn bản từ CV. Vui lòng đảm bảo tệp PDF chứa văn bản có thể chọn/sao chép được (không phải hình ảnh quét/ảnh chụp).',
      path: 'cv',
    },
  ]);

export const CvNotValidException = () =>
  new UnprocessableEntityException([
    {
      message:
        'The uploaded file does not have a valid CV structure (missing skills, experience, and education).',
      path: 'cv',
    },
  ]);

export const CvEncryptedException = () =>
  new BadRequestException([
    { message: 'Tệp PDF đã bị khoá mật khẩu, không thể đọc.', path: 'cv' },
  ]);

export const CvAiUnavailableException = (detail?: string) =>
  new ServiceUnavailableException([
    {
      message: detail
        ? `The AI CV analysis service is unavailable: ${detail}`
        : 'The AI CV analysis service is unavailable. Please try again later.',
      path: 'cv',
    },
  ]);

export const CvAnalysisNotFoundException = () =>
  new NotFoundException([
    { message: ProfileMessage.CV_ANALYSIS_NOT_FOUND, path: 'analysisId' },
  ]);

export const CvAnalysisNotPendingException = () =>
  new BadRequestException([
    { message: ProfileMessage.CV_ANALYSIS_NOT_PENDING, path: 'analysisId' },
  ]);

export const CvAnalysisStaleException = () =>
  new BadRequestException([
    { message: ProfileMessage.CV_ANALYSIS_STALE, path: 'analysisId' },
  ]);
