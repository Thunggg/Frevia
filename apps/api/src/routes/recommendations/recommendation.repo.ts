import { Injectable } from '@nestjs/common';
import { AiDocumentType, Prisma } from '@prisma/client';

import { PrismaService } from '../../shared/services/prisma.service';

// Hồ sơ freelancer đã gom đủ dữ liệu để dựng payload CV + xếp hạng.
export type FreelancerDocument = {
  profileId: number;
  userId: number;
  displayName: string | null;
  avatarUrl: string | null;
  title: string | null;
  bio: string | null;
  cvUrl: string | null;
  skills: Array<{ name: string; proficiencyLevel: number }>;
  experiences: Array<{
    title: string | null;
    company: string | null;
    startDate: string | null;
    endDate: string | null;
    isCurrent: boolean;
    description: string | null;
  }>;
  educations: Array<{
    degree: string | null;
    school: string | null;
    startYear: number | null;
    endYear: number | null;
  }>;
  portfolioItems?: Array<{
    title: string;
    description: string | null;
    technologies: string[];
  }>;
  languages?: string[];
  certifications?: string[];
  legacyExperience: string[];
};

// Job đã gom đủ dữ liệu để dựng payload JD + hiển thị card.
export type JobDocument = {
  id: number;
  clientId: number;
  slug: string;
  title: string;
  description: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  budgetType: Prisma.JobGetPayload<{
    select: typeof jobSelect;
  }>['budgetType'];
  status: Prisma.JobGetPayload<{ select: typeof jobSelect }>['status'];
  createdAt: Date;
  skills: string[];
  categories?: string[];
};

export type RecommendationRow = {
  requesterId: number;
  sourceType: AiDocumentType;
  sourceDocumentId: number;
  targetType: AiDocumentType;
  targetDocumentId: number;
  semanticScore: number;
  skillScore: number;
  experienceScore: number;
  budgetScore: number;
  preferenceScore: number;
  finalScore: number;
  rankingVersion: string;
  embeddingModel: string;
};

export type CachedRecommendationRow = {
  id: number;
  targetDocumentId: number;
  semanticScore: number;
  skillScore: number;
  experienceScore: number;
  budgetScore: number;
  preferenceScore: number;
  finalScore: number;
  createdAt?: Date;
};

const freelancerSelect = {
  id: true,
  title: true,
  experience: true,
  languages: true,
  certifications: true,
  cvUrl: true,
  profile: {
    select: {
      userId: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
    },
  },
  skills: {
    select: {
      proficiencyLevel: true,
      skill: { select: { name: true } },
    },
  },
  experiences: {
    where: { deletedAt: null },
    orderBy: { startDate: Prisma.SortOrder.desc },
    select: {
      title: true,
      company: true,
      startDate: true,
      endDate: true,
      isCurrent: true,
      description: true,
    },
  },
  educations: {
    where: { deletedAt: null },
    select: {
      degree: true,
      school: true,
      startYear: true,
      endYear: true,
    },
  },
  portfolioItems: {
    where: { deletedAt: null },
    orderBy: { createdAt: Prisma.SortOrder.desc },
    take: 10,
    select: {
      title: true,
      description: true,
      technologies: true,
    },
  },
} satisfies Prisma.FreelancerProfileSelect;

const jobSelect = {
  id: true,
  clientId: true,
  slug: true,
  title: true,
  description: true,
  budgetMin: true,
  budgetMax: true,
  budgetType: true,
  status: true,
  createdAt: true,
  expiryDate: true,
  positionsRequired: true,
  positionsFilled: true,
  skills: { select: { skill: { select: { name: true } } } },
  jobCategories: { select: { category: { select: { name: true } } } },
} satisfies Prisma.JobSelect;

@Injectable()
export class RecommendationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findFreelancerByUserId(
    userId: number,
  ): Promise<FreelancerDocument | null> {
    const profile = await this.prisma.freelancerProfile.findFirst({
      where: {
        profile: {
          userId,
          user: { isBanned: false, deletedAt: null },
        },
      },
      select: freelancerSelect,
    });

    return profile ? mapFreelancer(profile) : null;
  }

  async findFreelancerByProfileId(
    profileId: number,
  ): Promise<FreelancerDocument | null> {
    const profile = await this.prisma.freelancerProfile.findUnique({
      where: { id: profileId },
      select: freelancerSelect,
    });

    return profile ? mapFreelancer(profile) : null;
  }

  async findJobById(jobId: number): Promise<JobDocument | null> {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        deletedAt: null,
        client: { isBanned: false, deletedAt: null },
      },
      select: jobSelect,
    });

    return job ? mapJob(job) : null;
  }

  async findOpenJobsByIdsForUser(
    ids: number[],
    options: { excludeClientId?: number; excludeAppliedByUserId?: number },
  ): Promise<JobDocument[]> {
    if (ids.length === 0) {
      return [];
    }
    const jobs = await this.prisma.job.findMany({
      where: {
        id: { in: ids },
        status: 'OPEN',
        deletedAt: null,
        client: { isBanned: false, deletedAt: null },
        positionsFilled: { lt: this.prisma.job.fields.positionsRequired },
        OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }],
        ...(options.excludeClientId !== undefined && {
          clientId: { not: options.excludeClientId },
        }),
        ...(options.excludeAppliedByUserId !== undefined && {
          proposals: {
            none: {
              freelancerId: options.excludeAppliedByUserId,
              deletedAt: null,
              status: { not: 'WITHDRAWN' },
            },
          },
        }),
      },
      select: jobSelect,
    });
    return jobs.map(mapJob);
  }

  async findEligibleFreelancersByProfileIds(
    profileIds: number[],
    options: { excludeUserId?: number; jobId?: number },
  ): Promise<FreelancerDocument[]> {
    if (profileIds.length === 0) {
      return [];
    }
    const profiles = await this.prisma.freelancerProfile.findMany({
      where: {
        id: { in: profileIds },
        idVerified: true,
        profile: {
          availabilityStatus: { not: 'BUSY' },
          ...(options.excludeUserId !== undefined && {
            userId: { not: options.excludeUserId },
          }),
          user: {
            isBanned: false,
            deletedAt: null,
            ...(options.jobId !== undefined && {
              proposals: {
                none: {
                  jobId: options.jobId,
                  deletedAt: null,
                  status: { not: 'WITHDRAWN' },
                },
              },
            }),
          },
        },
      },
      select: freelancerSelect,
    });
    return profiles.map(mapFreelancer);
  }

  async findDismissedTargetIds(
    userId: number,
    targetType: 'cv' | 'jd',
  ): Promise<Set<number>> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ target_id: number }>>`
        SELECT target_id
        FROM ai.match_dismissals
        WHERE user_id = ${userId} AND target_type = ${targetType}
      `;
      return new Set(rows.map((r) => Number(r.target_id)));
    } catch {
      return new Set();
    }
  }

  /** UC-44.07: Write dismissal directly to Supabase ai.match_dismissals so it works even if AI server is offline. */
  async saveDismissal(input: {
    userId: number;
    targetType: 'cv' | 'jd';
    targetId: number;
    reason?: string;
  }): Promise<{ dismissed: boolean; targetType: 'cv' | 'jd'; targetId: number }> {
    await this.prisma.$executeRaw`
      INSERT INTO ai.match_dismissals (user_id, target_type, target_id, reason)
      VALUES (${input.userId}, ${input.targetType}, ${input.targetId}, ${input.reason ?? null})
      ON CONFLICT (user_id, target_type, target_id) DO UPDATE SET
        reason = COALESCE(EXCLUDED.reason, ai.match_dismissals.reason),
        created_at = NOW()
    `;
    return {
      dismissed: true,
      targetType: input.targetType,
      targetId: input.targetId,
    };
  }

  async findLatestCachedForSource(params: {
    requesterId: number;
    sourceType: AiDocumentType;
    sourceDocumentId: number;
    targetType: AiDocumentType;
    since?: Date;
    limit?: number;
  }): Promise<CachedRecommendationRow[]> {
    const rows = await this.prisma.recommendation.findMany({
      where: {
        requesterId: params.requesterId,
        sourceType: params.sourceType,
        sourceDocumentId: params.sourceDocumentId,
        targetType: params.targetType,
        ...(params.since ? { createdAt: { gte: params.since } } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      distinct: ['targetDocumentId'],
      take: Math.max(params.limit ?? 20, 20),
      select: {
        id: true,
        targetDocumentId: true,
        semanticScore: true,
        skillScore: true,
        experienceScore: true,
        budgetScore: true,
        preferenceScore: true,
        finalScore: true,
        createdAt: true,
      },
    });
    return rows.sort((a, b) => b.finalScore - a.finalScore);
  }

  async findJobsByIds(ids: number[]): Promise<JobDocument[]> {
    if (ids.length === 0) {
      return [];
    }
    const jobs = await this.prisma.job.findMany({
      where: {
        id: { in: ids },
        status: 'OPEN',
        deletedAt: null,
        client: { isBanned: false, deletedAt: null },
        positionsFilled: { lt: this.prisma.job.fields.positionsRequired },
        OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }],
      },
      select: jobSelect,
    });
    return jobs.map(mapJob);
  }

  async findFreelancersByProfileIds(
    profileIds: number[],
  ): Promise<FreelancerDocument[]> {
    if (profileIds.length === 0) {
      return [];
    }
    const profiles = await this.prisma.freelancerProfile.findMany({
      where: {
        id: { in: profileIds },
        profile: {
          user: { isBanned: false, deletedAt: null },
        },
      },
      select: freelancerSelect,
    });
    return profiles.map(mapFreelancer);
  }

  /** Job OPEN còn nhận ứng viên, loại job của chính người yêu cầu và job đã nộp proposal. */
  async listOpenJobs(options: {
    excludeClientId?: number;
    excludeAppliedByUserId?: number;
    skillNames?: string[];
    limit: number;
    offset?: number;
  }): Promise<JobDocument[]> {
    const whereBase: Prisma.JobWhereInput = {
      status: 'OPEN',
      deletedAt: null,
      client: { isBanned: false, deletedAt: null },
      positionsFilled: { lt: this.prisma.job.fields.positionsRequired },
      OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }],
      ...(options.excludeClientId !== undefined && {
        clientId: { not: options.excludeClientId },
      }),
      ...(options.excludeAppliedByUserId !== undefined && {
        proposals: {
          none: {
            freelancerId: options.excludeAppliedByUserId,
            deletedAt: null,
            status: { not: 'WITHDRAWN' },
          },
        },
      }),
    };

    if (options.skillNames && options.skillNames.length > 0) {
      const matchingJobs = await this.prisma.job.findMany({
        where: {
          ...whereBase,
          skills: {
            some: {
              skill: {
                name: { in: options.skillNames, mode: 'insensitive' },
              },
            },
          },
        },
        select: jobSelect,
      });

      const skillSet = new Set(
        options.skillNames.map((s) => s.trim().toLowerCase()),
      );
      matchingJobs.sort((a, b) => {
        const matchA = a.skills.filter((s) =>
          skillSet.has(s.skill.name.toLowerCase()),
        ).length;
        const matchB = b.skills.filter((s) =>
          skillSet.has(s.skill.name.toLowerCase()),
        ).length;
        if (matchB !== matchA) return matchB - matchA;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      const selected = matchingJobs.slice(0, options.limit);
      if (selected.length < options.limit) {
        const remainingLimit = options.limit - selected.length;
        const excludeIds = selected.map((j) => j.id);
        const supplementJobs = await this.prisma.job.findMany({
          where: {
            ...whereBase,
            id: { notIn: excludeIds },
          },
          orderBy: { createdAt: Prisma.SortOrder.desc },
          take: remainingLimit,
          select: jobSelect,
        });
        selected.push(...supplementJobs);
      }

      return selected.map(mapJob);
    }

    const jobs = await this.prisma.job.findMany({
      where: whereBase,
      orderBy: [
        { createdAt: Prisma.SortOrder.desc },
        { id: Prisma.SortOrder.desc },
      ],
      ...(options.offset ? { skip: options.offset } : {}),
      take: options.limit,
      select: jobSelect,
    });

    return jobs.map(mapJob);
  }

  /** Hồ sơ freelancer có kỹ năng, loại chính người yêu cầu, chưa KYC hoặc đang quá tải. */
  async listFreelancers(options: {
    excludeUserId?: number;
    requireKyc?: boolean;
    excludeBusy?: boolean;
    skillNames?: string[];
    limit: number;
    offset?: number;
  }): Promise<FreelancerDocument[]> {
    const whereBase: Prisma.FreelancerProfileWhereInput = {
      skills: { some: {} },
      ...(options.requireKyc ? { idVerified: true } : {}),
      profile: {
        ...(options.excludeUserId !== undefined && {
          userId: { not: options.excludeUserId },
        }),
        ...(options.excludeBusy
          ? { availabilityStatus: { not: 'BUSY' } }
          : {}),
        user: { isBanned: false, deletedAt: null },
      },
    };

    if (options.skillNames && options.skillNames.length > 0) {
      const matchingProfiles = await this.prisma.freelancerProfile.findMany({
        where: {
          ...whereBase,
          skills: {
            some: {
              skill: {
                name: { in: options.skillNames, mode: 'insensitive' },
              },
            },
          },
        },
        select: freelancerSelect,
      });

      const skillSet = new Set(
        options.skillNames.map((s) => s.trim().toLowerCase()),
      );
      matchingProfiles.sort((a, b) => {
        const matchA = a.skills.filter((s) =>
          skillSet.has(s.skill.name.toLowerCase()),
        ).length;
        const matchB = b.skills.filter((s) =>
          skillSet.has(s.skill.name.toLowerCase()),
        ).length;
        if (matchB !== matchA) return matchB - matchA;
        return b.id - a.id;
      });

      const selected = matchingProfiles.slice(0, options.limit);
      if (selected.length < options.limit) {
        const remainingLimit = options.limit - selected.length;
        const excludeIds = selected.map((p) => p.id);
        const supplement = await this.prisma.freelancerProfile.findMany({
          where: {
            ...whereBase,
            id: { notIn: excludeIds },
          },
          orderBy: { updatedAt: Prisma.SortOrder.desc },
          take: remainingLimit,
          select: freelancerSelect,
        });
        selected.push(...supplement);
      }

      return selected.map(mapFreelancer);
    }

    const profiles = await this.prisma.freelancerProfile.findMany({
      where: whereBase,
      orderBy: [
        { updatedAt: Prisma.SortOrder.desc },
        { id: Prisma.SortOrder.desc },
      ],
      ...(options.offset ? { skip: options.offset } : {}),
      take: options.limit,
      select: freelancerSelect,
    });

    return profiles.map(mapFreelancer);
  }

  async clearCachedRecommendations(params: {
    requesterId: number;
    sourceType: AiDocumentType;
    sourceDocumentId: number;
    targetType: AiDocumentType;
  }): Promise<void> {
    await this.prisma.recommendation.deleteMany({
      where: {
        requesterId: params.requesterId,
        sourceType: params.sourceType,
        sourceDocumentId: params.sourceDocumentId,
        targetType: params.targetType,
      },
    });
  }

  async saveRecommendations(
    rows: RecommendationRow[],
  ): Promise<Array<{ id: number; targetDocumentId: number }>> {
    if (rows.length === 0) {
      return [];
    }

    return this.prisma.$transaction(
      rows.map((row) =>
        this.prisma.recommendation.create({
          data: row,
          select: { id: true, targetDocumentId: true },
        }),
      ),
    );
  }

  async findRecommendationById(id: number) {
    return this.prisma.recommendation.findUnique({ where: { id } });
  }

  /** Lấy bản ghi gợi ý gần nhất đã lưu theo từng target để fallback khi AI offline. */
  async findLatestRecommendations(params: {
    requesterId: number;
    sourceType: AiDocumentType;
    sourceDocumentId: number;
    targetType: AiDocumentType;
    targetDocumentIds: number[];
  }): Promise<CachedRecommendationRow[]> {
    if (params.targetDocumentIds.length === 0) {
      return [];
    }

    return this.prisma.recommendation.findMany({
      where: {
        requesterId: params.requesterId,
        sourceType: params.sourceType,
        sourceDocumentId: params.sourceDocumentId,
        targetType: params.targetType,
        targetDocumentId: { in: params.targetDocumentIds },
      },
      orderBy: [
        { targetDocumentId: 'asc' },
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
      distinct: ['targetDocumentId'],
      select: {
        id: true,
        targetDocumentId: true,
        semanticScore: true,
        skillScore: true,
        experienceScore: true,
        budgetScore: true,
        preferenceScore: true,
        finalScore: true,
      },
    });
  }
}

function mapFreelancer(
  profile: Prisma.FreelancerProfileGetPayload<{
    select: typeof freelancerSelect;
  }>,
): FreelancerDocument {
  return {
    profileId: profile.id,
    userId: profile.profile.userId,
    displayName: profile.profile.displayName,
    avatarUrl: profile.profile.avatarUrl,
    title: profile.title,
    bio: profile.profile.bio,
    cvUrl: profile.cvUrl,
    skills: profile.skills.map((item) => ({
      name: item.skill.name,
      proficiencyLevel: item.proficiencyLevel,
    })),
    experiences: profile.experiences,
    educations: profile.educations,
    portfolioItems: profile.portfolioItems ?? [],
    languages: profile.languages ?? [],
    certifications: profile.certifications ?? [],
    legacyExperience: profile.experience,
  };
}

function mapJob(
  job: Prisma.JobGetPayload<{ select: typeof jobSelect }>,
): JobDocument {
  return {
    id: job.id,
    clientId: job.clientId,
    slug: job.slug,
    title: job.title,
    description: job.description,
    budgetMin: job.budgetMin === null ? null : Number(job.budgetMin),
    budgetMax: job.budgetMax === null ? null : Number(job.budgetMax),
    budgetType: job.budgetType,
    status: job.status,
    createdAt: job.createdAt,
    skills: job.skills.map((item) => item.skill.name),
    categories: (job.jobCategories ?? []).map((item) => item.category.name),
  };
}
