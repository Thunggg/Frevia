import { Injectable } from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import {
  CreateJobAlertBodyType,
  DeleteJobAlertResponseType,
  JobAlertType,
  MAX_JOB_ALERTS_PER_USER,
  MatchingJobItemType,
  RoleName,
  UpdateJobAlertBodyType,
} from '@shared/types';
import {
  FailedToCreateJobAlertException,
  FailedToDeleteJobAlertException,
  FailedToLoadJobAlertException,
  FailedToUpdateJobAlertException,
  JobAlertDuplicateCriteriaException,
  JobAlertKeywordOrSkillRequiredException,
  JobAlertLimitExceededException,
  JobAlertNotFoundException,
  JobAlertOnlyForFreelancerException,
} from './job-alert.error';
import { JobAlertRepository } from './job-alert.repo';

@Injectable()
export class JobAlertService {
  constructor(private readonly jobAlertRepository: JobAlertRepository) {}

  private assertFreelancerRole(roleName: string): void {
    if (roleName !== RoleName.FREELANCER) {
      throw JobAlertOnlyForFreelancerException();
    }
  }

  private deduplicateSkills(skills?: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of skills ?? []) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(trimmed);
    }
    return result;
  }

  private normalizeCriteria(keywords?: string | null, skills?: string[]) {
    const normalizedKeyword = keywords?.trim().toLowerCase() || null;
    const sortedSkills = Array.from(
      new Set(
        (skills ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean),
      ),
    ).sort();
    return { normalizedKeyword, sortedSkills };
  }

  async getJobAlerts(
    userId: number,
    roleName: string,
  ): Promise<JobAlertType[]> {
    this.assertFreelancerRole(roleName);
    try {
      return await this.jobAlertRepository.findAllByUserId(userId);
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToLoadJobAlertException();
      }
      throw error;
    }
  }

  async getJobAlertDetail(
    userId: number,
    roleName: string,
    id: number,
  ): Promise<JobAlertType> {
    this.assertFreelancerRole(roleName);
    try {
      const jobAlert = await this.jobAlertRepository.findByIdAndUserId(
        id,
        userId,
      );
      if (!jobAlert) throw JobAlertNotFoundException();
      return jobAlert;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToLoadJobAlertException();
      }
      throw error;
    }
  }

  async createJobAlert(
    userId: number,
    roleName: string,
    body: CreateJobAlertBodyType,
  ): Promise<JobAlertType> {
    this.assertFreelancerRole(roleName);

    // BR-JA01: Giới hạn tối đa 10 Job Alerts / Freelancer
    const currentCount = await this.jobAlertRepository.countByUserId(userId);
    if (currentCount >= MAX_JOB_ALERTS_PER_USER) {
      throw JobAlertLimitExceededException();
    }

    const cleanedSkills = this.deduplicateSkills(body.skills);
    const cleanedChannels = Array.from(new Set(body.channels ?? ['IN_APP']));

    // BR-JA02: Chống trùng lặp tiêu chí
    const { normalizedKeyword, sortedSkills } = this.normalizeCriteria(
      body.keywords,
      cleanedSkills,
    );
    const duplicate = await this.jobAlertRepository.findDuplicate(
      userId,
      normalizedKeyword,
      sortedSkills,
    );
    if (duplicate) {
      throw JobAlertDuplicateCriteriaException();
    }

    try {
      return await this.jobAlertRepository.create(userId, {
        ...body,
        skills: cleanedSkills,
        channels: cleanedChannels,
      });
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToCreateJobAlertException();
      }
      throw error;
    }
  }

  async updateJobAlert(
    userId: number,
    roleName: string,
    id: number,
    body: UpdateJobAlertBodyType,
  ): Promise<JobAlertType> {
    this.assertFreelancerRole(roleName);

    const existing = await this.jobAlertRepository.findByIdAndUserId(
      id,
      userId,
    );
    if (!existing) throw JobAlertNotFoundException();

    const sanitizedBody: UpdateJobAlertBodyType = {
      ...body,
      ...(body.skills !== undefined
        ? { skills: this.deduplicateSkills(body.skills) }
        : {}),
      ...(body.channels !== undefined
        ? { channels: Array.from(new Set(body.channels)) }
        : {}),
    };

    // Nếu có cập nhật tiêu chí tìm kiếm, kiểm tra toàn vẹn tiêu chí (BR-JA-07) và chống trùng lặp
    if (
      sanitizedBody.keywords !== undefined ||
      sanitizedBody.skills !== undefined
    ) {
      const targetKeywords =
        sanitizedBody.keywords !== undefined
          ? sanitizedBody.keywords
          : existing.keywords;
      const targetSkills =
        sanitizedBody.skills !== undefined
          ? sanitizedBody.skills
          : existing.skills;

      const { normalizedKeyword, sortedSkills } = this.normalizeCriteria(
        targetKeywords,
        targetSkills,
      );
      if (!normalizedKeyword && sortedSkills.length === 0) {
        throw JobAlertKeywordOrSkillRequiredException();
      }
      const duplicate = await this.jobAlertRepository.findDuplicate(
        userId,
        normalizedKeyword,
        sortedSkills,
        id,
      );
      if (duplicate) {
        throw JobAlertDuplicateCriteriaException();
      }
    }

    try {
      const jobAlert = await this.jobAlertRepository.update(
        id,
        userId,
        sanitizedBody,
      );
      if (!jobAlert) throw JobAlertNotFoundException();
      return jobAlert;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateJobAlertException();
      }
      throw error;
    }
  }

  async deleteJobAlert(
    userId: number,
    roleName: string,
    id: number,
  ): Promise<DeleteJobAlertResponseType> {
    this.assertFreelancerRole(roleName);
    try {
      const deleted = await this.jobAlertRepository.delete(id, userId);
      if (!deleted) throw JobAlertNotFoundException();
      return { success: true };
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToDeleteJobAlertException();
      }
      throw error;
    }
  }

  async getMatchingJobs(
    userId: number,
    roleName: string,
    id: number,
  ): Promise<MatchingJobItemType[]> {
    this.assertFreelancerRole(roleName);
    const alert = await this.jobAlertRepository.findByIdAndUserId(id, userId);
    if (!alert) {
      throw JobAlertNotFoundException();
    }

    try {
      return await this.jobAlertRepository.findMatchingJobs(
        userId,
        alert.keywords ?? null,
        alert.skills,
        5,
      );
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToLoadJobAlertException();
      }
      throw error;
    }
  }
}
