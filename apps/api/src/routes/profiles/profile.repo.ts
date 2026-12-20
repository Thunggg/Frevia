import { Injectable } from '@nestjs/common';
import { RoleName } from '@shared/types';
import {
  AvailabilityStatus,
  CvAnalysisStatus,
  CvSourceType,
  Prisma,
  ProfileContentSource,
} from '@prisma/client';
import { PrismaService } from '../../shared/services/prisma.service';
import { calculateFreelancerProfileStrength } from '../../shared/utils/profile-strength';
import { refreshFreelancerStrength } from '../../shared/utils/refresh-freelancer-strength';

export type CvAnalysisCreateData = {
  freelancerProfileId: number;
  cvUrl: string | null;
  cvFileName: string | null;
  cvUploadedAt: Date | null;
  source: CvSourceType;
  pages: number;
  chars: number;
  truncated: boolean;
  ocrUsed: boolean;
  model: string | null;
  durationMs: number | null;
  warnings: string[];
  payload: unknown;
};

export type CvAnalysisConfirmInput = {
  analysisId: number;
  freelancerProfileId: number;
  skills: { skillId: number; proficiencyLevel: number }[];
  experience: {
    title: string | null;
    company: string | null;
    startDate: string | null;
    endDate: string | null;
    isCurrent: boolean;
    description: string | null;
  }[];
  education: {
    degree: string | null;
    school: string | null;
    startYear: number | null;
    endYear: number | null;
    description: string | null;
  }[];
  projects: {
    name: string;
    technologies: string[];
    description: string | null;
  }[];
  summary?: string | null;
  overwriteBio?: boolean;
};

export function formatExperienceLine(item: {
  title?: string | null;
  company?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
}): string {
  const parts: string[] = [];
  if (item.title && item.company) {
    parts.push(`${item.title} - ${item.company}`);
  } else if (item.title) {
    parts.push(item.title);
  } else if (item.company) {
    parts.push(item.company);
  }

  const dateParts: string[] = [];
  if (item.startDate) dateParts.push(item.startDate);
  if (item.isCurrent) {
    dateParts.push('Nay');
  } else if (item.endDate) {
    dateParts.push(item.endDate);
  }

  if (dateParts.length > 0) {
    parts.push(`(${dateParts.join(' - ')})`);
  }

  return parts.join(' ').trim().slice(0, 255);
}

export function formatEducationLine(item: {
  degree?: string | null;
  school?: string | null;
  startYear?: number | null;
  endYear?: number | null;
}): string {
  const parts: string[] = [];
  if (item.degree && item.school) {
    parts.push(`${item.degree} - ${item.school}`);
  } else if (item.degree) {
    parts.push(item.degree);
  } else if (item.school) {
    parts.push(item.school);
  }

  const yearParts: string[] = [];
  if (item.startYear) yearParts.push(String(item.startYear));
  if (item.endYear) yearParts.push(String(item.endYear));

  if (yearParts.length > 0) {
    parts.push(`(${yearParts.join(' - ')})`);
  }

  return parts.join(' ').trim().slice(0, 255);
}

@Injectable()
export class ProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async findOneFreelancerProfile(
    identityFilter: { id: number } | { userId: number },
  ) {
    return this.prisma.profile.findFirst({
      where: {
        ...identityFilter,
        user: {
          deletedAt: null,
          OR: [
            { role: { name: RoleName.FREELANCER } },
            {
              userRoles: {
                some: {
                  role: { name: RoleName.FREELANCER, deletedAt: null },
                },
              },
            },
          ],
        },
      },
      include: {
        freelancerProfile: true,
        user: {
          include: {
            role: true,
            userRoles: {
              where: { role: { deletedAt: null } },
              include: { role: true },
            },
          },
        },
      },
    });
  }

  async findFreelancerProfileById(
    profileId: number,
    lookupBy: 'auto' | 'user' = 'auto',
  ) {
    if (lookupBy === 'user') {
      return this.findOneFreelancerProfile({ userId: profileId });
    }

    const byProfileId = await this.findOneFreelancerProfile({ id: profileId });
    if (byProfileId) {
      return byProfileId;
    }

    return this.findOneFreelancerProfile({ userId: profileId });
  }

  async updateFreelancerProfile(
    profileId: number,
    data: {
      displayName: string;
      title: string;
      bio?: string | null;
      availabilityStatus?: AvailabilityStatus;
      education?: string[] | null;
      certifications?: string[] | null;
      languages?: string[] | null;
      experience?: string[] | null;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const freelancerProfile = await tx.freelancerProfile.findUnique({
        where: { profileId },
        select: {
          _count: {
            select: {
              skills: true,
              portfolioItems: { where: { deletedAt: null } },
            },
          },
        },
      });
      const profileCompletionPercent = calculateFreelancerProfileStrength({
        ...data,
        skillCount: freelancerProfile?._count.skills ?? 0,
        portfolioCount: freelancerProfile?._count.portfolioItems ?? 0,
      });

      // 1. Update Profile fields
      await tx.profile.update({
        where: { id: profileId },
        data: {
          displayName: data.displayName,
          bio: data.bio ?? null,
          availabilityStatus: data.availabilityStatus,
          profileCompletionPercent,
        },
      });

      // 2. Upsert FreelancerProfile fields
      // Lưu ý: education/certifications/languages là String[] (không nullable),
      // null → [] (xoá hết mục)
      await tx.freelancerProfile.upsert({
        where: { profileId },
        update: {
          title: data.title,
          education: data.education ?? [],
          certifications: data.certifications ?? [],
          languages: data.languages ?? [],
          experience: data.experience ?? [],
        },
        create: {
          profileId,
          title: data.title,
          education: data.education ?? [],
          certifications: data.certifications ?? [],
          languages: data.languages ?? [],
          experience: data.experience ?? [],
        },
      });

      // 3. Fetch the fully updated profile to return
      return tx.profile.findUnique({
        where: { id: profileId },
        include: {
          freelancerProfile: true,
        },
      });
    });
  }

  updateCv(
    profileId: number,
    data: { cvUrl: string; cvFileName: string; cvPublicId: string | null },
  ) {
    return this.prisma.freelancerProfile.upsert({
      where: { profileId },
      update: { ...data, cvUploadedAt: new Date() },
      create: { profileId, ...data, cvUploadedAt: new Date() },
    });
  }

  async clearCv(profileId: number) {
    return this.prisma.freelancerProfile.update({
      where: { profileId },
      data: {
        cvUrl: null,
        cvFileName: null,
        cvPublicId: null,
        cvUploadedAt: null,
      },
    });
  }

  async findSkillsByProfileId(profileId: number) {
    const freelancerProfile = await this.prisma.freelancerProfile.findUnique({
      where: { profileId },
    });
    if (!freelancerProfile) return [];
    return this.prisma.freelancerSkill.findMany({
      where: {
        freelancerProfileId: freelancerProfile.id,
        skill: { deletedAt: null },
      },
      include: { skill: true },
      orderBy: { skill: { name: 'asc' } },
    });
  }

  async searchActiveCatalogSkills(search?: string) {
    return this.prisma.skill.findMany({
      where: {
        deletedAt: null,
        ...(search && {
          name: { contains: search, mode: Prisma.QueryMode.insensitive },
        }),
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 50,
    });
  }

  async findOrCreateCatalogSkill(name: string) {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Skill name is required.');
    }

    const existing = await this.prisma.skill.findFirst({
      where: {
        deletedAt: null,
        name: { equals: trimmed, mode: Prisma.QueryMode.insensitive },
      },
    });
    if (existing) return existing;

    const slug = await this.generateUniqueSlug(trimmed);
    return this.prisma.skill.create({ data: { name: trimmed, slug } });
  }

  async findSkillByProfileIdAndSkillId(profileId: number, skillId: number) {
    const freelancerProfile = await this.prisma.freelancerProfile.findUnique({
      where: { profileId },
    });
    if (!freelancerProfile) return null;
    return this.prisma.freelancerSkill.findFirst({
      where: {
        freelancerProfileId: freelancerProfile.id,
        skillId,
      },
    });
  }

  async addSkillToProfile(
    profileId: number,
    skillId: number,
    proficiencyLevel: number,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const freelancerProfile = await transaction.freelancerProfile.upsert({
        where: { profileId },
        update: {},
        create: { profileId },
      });
      const skill = await transaction.freelancerSkill.create({
        data: {
          freelancerProfileId: freelancerProfile.id,
          skillId,
          proficiencyLevel,
        },
        include: { skill: true },
      });
      await refreshFreelancerStrength(transaction, profileId);
      return skill;
    });
  }

  private slugify(value: string): string {
    return value
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = this.slugify(name) || 'skill';
    let slug = base;
    let suffix = 2;
    while (
      await this.prisma.skill.findFirst({
        where: { slug },
        select: { id: true },
      })
    ) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }
    return slug;
  }

  async findSkillById(skillId: number) {
    return this.prisma.freelancerSkill.findUnique({
      where: { id: skillId },
      include: {
        freelancerProfile: {
          include: {
            profile: true,
          },
        },
      },
    });
  }

  async deleteSkill(skillId: number) {
    return this.prisma.$transaction(async (transaction) => {
      const skill = await transaction.freelancerSkill.delete({
        where: { id: skillId },
        include: { freelancerProfile: { select: { profileId: true } } },
      });
      await refreshFreelancerStrength(
        transaction,
        skill.freelancerProfile.profileId,
      );
      return skill;
    });
  }

  /**
   * Tạo bản nháp phân tích mới. Bản nháp PENDING trước đó (nếu có) bị đánh dấu
   * DISCARDED để mỗi hồ sơ chỉ có tối đa một bản nháp đang chờ xác nhận.
   */
  createCvAnalysis(data: CvAnalysisCreateData) {
    return this.prisma.$transaction(async (tx) => {
      await tx.cvAnalysis.updateMany({
        where: {
          freelancerProfileId: data.freelancerProfileId,
          status: CvAnalysisStatus.PENDING,
        },
        data: {
          status: CvAnalysisStatus.DISCARDED,
          discardedAt: new Date(),
        },
      });
      return tx.cvAnalysis.create({
        data: { ...data, payload: data.payload as Prisma.InputJsonValue },
      });
    });
  }

  findPendingCvAnalysis(freelancerProfileId: number) {
    return this.prisma.cvAnalysis.findFirst({
      where: {
        freelancerProfileId,
        status: CvAnalysisStatus.PENDING,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findCvAnalysisById(analysisId: number) {
    return this.prisma.cvAnalysis.findUnique({
      where: { id: analysisId },
      include: {
        freelancerProfile: {
          select: {
            id: true,
            profileId: true,
            cvUrl: true,
            profile: { select: { userId: true } },
          },
        },
      },
    });
  }

  async discardCvAnalysis(analysisId: number) {
    const result = await this.prisma.cvAnalysis.updateMany({
      where: { id: analysisId, status: CvAnalysisStatus.PENDING },
      data: {
        status: CvAnalysisStatus.DISCARDED,
        discardedAt: new Date(),
      },
    });
    return result.count > 0;
  }

  async discardPendingCvAnalyses(freelancerProfileId: number) {
    await this.prisma.cvAnalysis.updateMany({
      where: {
        freelancerProfileId,
        status: CvAnalysisStatus.PENDING,
      },
      data: {
        status: CvAnalysisStatus.DISCARDED,
        discardedAt: new Date(),
      },
    });
  }

  /**
   * Ghi dữ liệu bản nháp đã xác nhận vào hồ sơ: FreelancerSkill /
   * FreelancerExperience / FreelancerEducation / PortfolioItem, rồi đánh dấu
   * CvAnalysis = CONFIRMED. Trả về `null` nếu bản nháp không còn ở PENDING
   * (đã xác nhận/huỷ ở nơi khác — optimistic claim).
   */
  async confirmCvAnalysis(input: CvAnalysisConfirmInput) {
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.cvAnalysis.updateMany({
        where: { id: input.analysisId, status: CvAnalysisStatus.PENDING },
        data: {
          status: CvAnalysisStatus.CONFIRMED,
          confirmedAt: new Date(),
        },
      });
      if (claimed.count === 0) return null;

      if (input.skills.length > 0) {
        await tx.freelancerSkill.createMany({
          data: input.skills.map((skill) => ({
            freelancerProfileId: input.freelancerProfileId,
            skillId: skill.skillId,
            proficiencyLevel: skill.proficiencyLevel,
          })),
          skipDuplicates: true,
        });
      }

      if (input.experience.length > 0) {
        await tx.freelancerExperience.createMany({
          data: input.experience.map((experience) => ({
            freelancerProfileId: input.freelancerProfileId,
            ...experience,
            source: ProfileContentSource.CV_IMPORT,
          })),
        });
      }

      if (input.education.length > 0) {
        await tx.freelancerEducation.createMany({
          data: input.education.map((education) => ({
            freelancerProfileId: input.freelancerProfileId,
            ...education,
            source: ProfileContentSource.CV_IMPORT,
          })),
        });
      }

      if (input.projects.length > 0) {
        await tx.portfolioItem.createMany({
          data: input.projects.map((project) => ({
            freelancerProfileId: input.freelancerProfileId,
            title: project.name,
            technologies: project.technologies,
            description: project.description,
            source: ProfileContentSource.CV_IMPORT,
          })),
        });
      }

      const freelancerProfile = await tx.freelancerProfile.findUniqueOrThrow({
        where: { id: input.freelancerProfileId },
        select: {
          profileId: true,
          title: true,
          education: true,
          experience: true,
          certifications: true,
          _count: {
            select: {
              skills: true,
              portfolioItems: { where: { deletedAt: null } },
            },
          },
        },
      });

      // Đồng bộ vào mảng String[] của FreelancerProfile (được hiển thị trên form Hồ sơ)
      const newExpLines = input.experience
        .map(formatExperienceLine)
        .filter((line) => line.length > 0);
      const existingExp = freelancerProfile.experience || [];
      const mergedExperience = Array.from(
        new Set([...existingExp, ...newExpLines]),
      ).slice(0, 20);

      const newEduLines = input.education
        .map(formatEducationLine)
        .filter((line) => line.length > 0);
      const existingEdu = freelancerProfile.education || [];
      const mergedEducation = Array.from(
        new Set([...existingEdu, ...newEduLines]),
      ).slice(0, 20);

      const suggestedTitle =
        !freelancerProfile.title && input.experience.length > 0
          ? input.experience.find((e) => e.title?.trim())?.title?.trim() || null
          : null;

      await tx.freelancerProfile.update({
        where: { id: input.freelancerProfileId },
        data: {
          experience: mergedExperience,
          education: mergedEducation,
          ...(suggestedTitle ? { title: suggestedTitle.slice(0, 255) } : {}),
        },
      });

      const profile = await tx.profile.findUniqueOrThrow({
        where: { id: freelancerProfile.profileId },
        select: { displayName: true, bio: true },
      });

      const rawSummary = (input.summary || '').trim();
      const updatedBio =
        rawSummary && (input.overwriteBio || !profile.bio)
          ? rawSummary.slice(0, 5000)
          : profile.bio;

      const profileCompletionPercent = calculateFreelancerProfileStrength({
        displayName: profile.displayName,
        bio: updatedBio,
        title: suggestedTitle || freelancerProfile.title,
        education: mergedEducation,
        certifications: freelancerProfile.certifications,
        skillCount: freelancerProfile._count.skills,
        portfolioCount: freelancerProfile._count.portfolioItems,
      });

      await tx.profile.update({
        where: { id: freelancerProfile.profileId },
        data: {
          bio: updatedBio,
          profileCompletionPercent,
        },
      });

      return { profileCompletionPercent };
    });
  }
}
