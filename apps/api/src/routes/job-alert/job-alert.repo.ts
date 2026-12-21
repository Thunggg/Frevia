import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CreateJobAlertBodyType,
  JobAlertType,
  MatchingJobItemType,
  UpdateJobAlertBodyType,
} from '@shared/types';
import { PrismaService } from '../../shared/services/prisma.service';

const jobAlertSelect = {
  id: true,
  userId: true,
  name: true,
  keywords: true,
  skills: true,
  frequency: true,
  channels: true,
  isActive: true,
  lastSentAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.JobAlertSelect;

@Injectable()
export class JobAlertRepository {
  constructor(private readonly prisma: PrismaService) {}

  async countByUserId(userId: number): Promise<number> {
    return this.prisma.jobAlert.count({
      where: { userId },
    });
  }

  async findAllByUserId(userId: number): Promise<JobAlertType[]> {
    return this.prisma.jobAlert.findMany({
      where: { userId },
      select: jobAlertSelect,
      orderBy: { createdAt: 'desc' },
    }) as Promise<JobAlertType[]>;
  }

  async findByIdAndUserId(
    id: number,
    userId: number,
  ): Promise<JobAlertType | null> {
    return this.prisma.jobAlert.findFirst({
      where: { id, userId },
      select: jobAlertSelect,
    }) as Promise<JobAlertType | null>;
  }

  async findDuplicate(
    userId: number,
    normalizedKeyword: string | null,
    sortedSkills: string[],
    excludeId?: number,
  ): Promise<JobAlertType | null> {
    const alerts = await this.prisma.jobAlert.findMany({
      where: {
        userId,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: jobAlertSelect,
    });

    const targetSkillsStr = sortedSkills.join(',');
    const found = alerts.find((alert) => {
      const alertKeyword = alert.keywords?.trim().toLowerCase() || null;
      const alertSkillsStr = Array.from(
        new Set(
          alert.skills.map((s) => s.trim().toLowerCase()).filter(Boolean),
        ),
      )
        .sort()
        .join(',');
      return (
        alertKeyword === normalizedKeyword && alertSkillsStr === targetSkillsStr
      );
    });

    return (found as JobAlertType) || null;
  }

  async create(
    userId: number,
    data: CreateJobAlertBodyType,
  ): Promise<JobAlertType> {
    return this.prisma.jobAlert.create({
      data: {
        userId,
        name: data.name ?? null,
        keywords: data.keywords ?? null,
        skills: data.skills ?? [],
        frequency: data.frequency,
        channels: data.channels,
        isActive: true,
      },
      select: jobAlertSelect,
    }) as Promise<JobAlertType>;
  }

  async update(
    id: number,
    userId: number,
    data: UpdateJobAlertBodyType,
  ): Promise<JobAlertType | null> {
    const updateData: Prisma.JobAlertUpdateManyMutationInput = {};
    if (data.name !== undefined) {
      updateData.name = data.name;
    }
    if (data.keywords !== undefined) {
      updateData.keywords = data.keywords;
    }
    if (data.skills !== undefined) {
      updateData.skills = data.skills;
    }
    if (data.frequency !== undefined) {
      updateData.frequency = data.frequency;
    }
    if (data.channels !== undefined) {
      updateData.channels = data.channels;
    }
    if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
    }

    const result = await this.prisma.jobAlert.updateMany({
      where: { id, userId },
      data: updateData,
    });

    if (!result.count) return null;
    return this.findByIdAndUserId(id, userId);
  }

  async delete(id: number, userId: number): Promise<boolean> {
    const result = await this.prisma.jobAlert.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }

  async findMatchingJobs(
    userId: number,
    keywords: string | null,
    skills: string[],
    limit = 5,
    createdAfter?: Date,
  ): Promise<MatchingJobItemType[]> {
    const now = new Date();
    const andConditions: Prisma.JobWhereInput[] = [
      { OR: [{ expiryDate: null }, { expiryDate: { gt: now } }] },
      { OR: [{ deadline: null }, { deadline: { gt: now } }] },
    ];

    const matchConditions: Prisma.JobWhereInput[] = [];

    if (keywords && keywords.trim()) {
      const trimmed = keywords.trim();
      matchConditions.push({
        OR: [
          { title: { contains: trimmed, mode: 'insensitive' } },
          { description: { contains: trimmed, mode: 'insensitive' } },
        ],
      });
    }

    if (skills && skills.length > 0) {
      matchConditions.push({
        skills: {
          some: {
            skill: {
              name: { in: skills, mode: 'insensitive' },
            },
          },
        },
      });
    }

    if (matchConditions.length > 0) {
      andConditions.push({ OR: matchConditions });
    }

    const where: Prisma.JobWhereInput = {
      status: 'OPEN',
      deletedAt: null,
      ...(createdAfter ? { createdAt: { gt: createdAfter } } : {}),
      clientId: { not: userId },
      client: { isBanned: false, deletedAt: null },
      proposals: { none: { freelancerId: userId } },
      AND: andConditions,
    };

    const jobs = await this.prisma.job.findMany({
      where,
      take: limit * 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        slug: true,
        budgetMin: true,
        budgetMax: true,
        budgetType: true,
        positionsFilled: true,
        positionsRequired: true,
        createdAt: true,
      },
    });

    return jobs
      .filter((job) => job.positionsFilled < job.positionsRequired)
      .slice(0, limit)
      .map((job) => ({
        id: job.id,
        title: job.title,
        slug: job.slug,
        budgetMin: job.budgetMin === null ? null : Number(job.budgetMin),
        budgetMax: job.budgetMax === null ? null : Number(job.budgetMax),
        budgetType: job.budgetType,
        createdAt: job.createdAt,
      }));
  }

  async findJobSnapshotForDispatch(jobId: number) {
    const now = new Date();
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        status: 'OPEN',
        deletedAt: null,
        client: { isBanned: false, deletedAt: null },
        AND: [
          { OR: [{ expiryDate: null }, { expiryDate: { gt: now } }] },
          { OR: [{ deadline: null }, { deadline: { gt: now } }] },
        ],
      },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        clientId: true,
        budgetMin: true,
        budgetMax: true,
        budgetType: true,
        positionsFilled: true,
        positionsRequired: true,
        createdAt: true,
        skills: {
          select: {
            skill: { select: { name: true } },
          },
        },
      },
    });

    if (!job || job.positionsFilled >= job.positionsRequired) {
      return null;
    }

    return {
      id: job.id,
      title: job.title,
      slug: job.slug,
      description: job.description,
      clientId: job.clientId,
      budgetMin: job.budgetMin === null ? null : Number(job.budgetMin),
      budgetMax: job.budgetMax === null ? null : Number(job.budgetMax),
      budgetType: job.budgetType,
      createdAt: job.createdAt,
      skills: job.skills.map((item) => item.skill.name),
    };
  }

  async findActiveInstantAlerts(excludeUserId: number) {
    return this.prisma.jobAlert.findMany({
      where: {
        isActive: true,
        frequency: 'INSTANT',
        userId: { not: excludeUserId },
        user: { isBanned: false, deletedAt: null },
      },
      select: {
        ...jobAlertSelect,
        user: {
          select: {
            email: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });
  }

  async findActiveDigestAlerts() {
    return this.prisma.jobAlert.findMany({
      where: {
        isActive: true,
        frequency: { in: ['DAILY', 'WEEKLY'] },
        user: { isBanned: false, deletedAt: null },
      },
      select: {
        ...jobAlertSelect,
        user: {
          select: {
            email: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });
  }

  async markAlertsSent(alertIds: number[], sentAt = new Date()): Promise<void> {
    if (alertIds.length === 0) return;
    await this.prisma.jobAlert.updateMany({
      where: { id: { in: alertIds } },
      data: { lastSentAt: sentAt },
    });
  }
}
