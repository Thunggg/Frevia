import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ManageJobAlertMessage } from '@shared/types';

export const JobAlertNotFoundException = () =>
  new NotFoundException([
    { message: ManageJobAlertMessage.NOT_FOUND, path: 'id' },
  ]);

export const JobAlertOnlyForFreelancerException = () =>
  new ForbiddenException([
    { message: ManageJobAlertMessage.ONLY_FOR_FREELANCER, path: 'roleName' },
  ]);

export const JobAlertLimitExceededException = () =>
  new BadRequestException([
    { message: ManageJobAlertMessage.LIMIT_EXCEEDED, path: 'limit' },
  ]);

export const JobAlertDuplicateCriteriaException = () =>
  new BadRequestException([
    { message: ManageJobAlertMessage.DUPLICATE_CRITERIA, path: 'keywords' },
  ]);

export const JobAlertKeywordOrSkillRequiredException = () =>
  new BadRequestException([
    {
      message: ManageJobAlertMessage.KEYWORD_OR_SKILL_REQUIRED,
      path: 'keywords',
    },
  ]);

export const FailedToCreateJobAlertException = () =>
  new InternalServerErrorException([
    { message: ManageJobAlertMessage.FAILED_TO_CREATE, path: '' },
  ]);

export const FailedToLoadJobAlertException = () =>
  new InternalServerErrorException([
    { message: ManageJobAlertMessage.FAILED_TO_LOAD, path: '' },
  ]);

export const FailedToUpdateJobAlertException = () =>
  new InternalServerErrorException([
    { message: ManageJobAlertMessage.FAILED_TO_UPDATE, path: '' },
  ]);

export const FailedToDeleteJobAlertException = () =>
  new InternalServerErrorException([
    { message: ManageJobAlertMessage.FAILED_TO_DELETE, path: '' },
  ]);
