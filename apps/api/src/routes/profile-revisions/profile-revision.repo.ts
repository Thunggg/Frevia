import { Injectable, Optional } from '@nestjs/common';
import {
  AvailabilityStatus,
  CvAnalysisStatus,
  NotificationType,
  Prisma,
  ProfileContentSource,
  ProfileRevisionType,
  RevisionStatus,
} from '@prisma/client';
import {
  formatEducationLine,
  formatExperienceLine,
} from '../profiles/profile.repo';
import { PrismaService } from '../../shared/services/prisma.service';
import { NotificationRealtimeService } from '../../shared/services/notification-realtime.service';
import { RoleName } from '@shared/types';
import {
  calculateClientProfileStrength,
  calculateExpertProfileStrength,
  calculateFreelancerProfileStrength,
} from '../../shared/utils/profile-strength';

const revisionSelect = {
  id: true,
  userId: true,
  profileId: true,
  profileType: true,
  status: true,
  currentData: true,
  proposedData: true,
  profileStrength: true,
  reviewNotes: true,
  createdAt: true,
  updatedAt: true,
  reviewedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      profile: { select: { displayName: true, avatarUrl: true } },
    },
  },
  admin: {
    select: {
      id: true,
      email: true,
      profile: { select: { displayName: true, avatarUrl: true } },
    },
  },
} as const;

export type CvImportPayload = {
  analysisId: number;
  freelancerProfileId: number;
  skills: Array<{
    skillId: number;
    skillName?: string;
    proficiencyLevel: number;
  }>;
  experience: Array<{
    title: string | null;
    company: string | null;
    startDate: string | null;
    endDate: string | null;
    isCurrent: boolean;
    description: string | null;
  }>;
  education: Array<{
    degree: string | null;
    school: string | null;
    startYear: number | null;
    endYear: number | null;
    description: string | null;
  }>;
  projects: Array<{
    name: string;
    technologies: string[];
    description: string | null;
  }>;
};

type FreelancerProposal = {
  displayName: string | null;
  title: string | null;
  bio?: string | null;
  availabilityStatus?: AvailabilityStatus;
  education?: string[] | null;
  certifications?: string[] | null;
  languages?: string[] | null;
  experience?: string[] | null;
  skills?: string[] | null;
  projects?: string[] | null;
  cvImport?: CvImportPayload | null;
};

type ClientProposal = {
  displayName: string | null;
  bio?: string | null;
  companyName: string | null;
  companyDescription?: string | null;
  website?: string | null;
};

type ExpertProposal = {
  displayName: string | null;
  title: string | null;
  bio?: string | null;
  expertise?: string[] | null;
  yearsOfExperience?: number | null;
  education?: string[] | null;
  certifications?: string[] | null;
  website?: string | null;
};

@Injectable()
export class ProfileRevisionRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: NotificationRealtimeService,
  ) {}

  findProfileForSnapshot(userId: number, profileId: number) {
    return this.prisma.profile.findFirst({
      where: { id: profileId, userId, user: { deletedAt: null } },
      include: {
        freelancerProfile: true,
        clientProfile: true,
        expertProfile: true,
      },
    });
  }

  async submit(
    userId: number,
    profileId: number,
    profileType: ProfileRevisionType,
    currentData: Prisma.InputJsonValue,
    proposedData: Prisma.InputJsonValue,
    profileStrength: number,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const pending = await transaction.profileRevision.findFirst({
        where: {
          userId,
          profileType,
          status: RevisionStatus.PENDING,
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true, proposedData: true },
      });

      if (pending) {
        let mergedProposedData: Prisma.InputJsonValue = proposedData;
        if (
          profileType === ProfileRevisionType.FREELANCER &&
          pending.proposedData &&
          typeof pending.proposedData === 'object' &&
          !Array.isArray(pending.proposedData) &&
          proposedData &&
          typeof proposedData === 'object' &&
          !Array.isArray(proposedData)
        ) {
          const prevProposed = pending.proposedData as Record<string, unknown>;
          const nextProposed = proposedData as Record<string, unknown>;
          if (prevProposed.cvImport && !nextProposed.cvImport) {
            mergedProposedData = {
              ...nextProposed,
              ...(prevProposed.skills !== undefined &&
              nextProposed.skills === undefined
                ? { skills: prevProposed.skills }
                : {}),
              ...(prevProposed.projects !== undefined &&
              nextProposed.projects === undefined
                ? { projects: prevProposed.projects }
                : {}),
              cvImport: prevProposed.cvImport,
            } as Prisma.InputJsonValue;
          }
        }
        return transaction.profileRevision.update({
          where: { id: pending.id },
          data: {
            profileId,
            currentData,
            proposedData: mergedProposedData,
            profileStrength,
            adminId: null,
            reviewNotes: null,
            reviewedAt: null,
          },
          select: revisionSelect,
        });
      }

      return transaction.profileRevision.create({
        data: {
          userId,
          profileId,
          profileType,
          currentData,
          proposedData,
          profileStrength,
        },
        select: revisionSelect,
      });
    });
  }

  /**
   * Claim a PENDING CvAnalysis draft and submit its selected changes into
   * the Admin `ProfileRevision` review queue in a single transaction.
   * Returns `null` if the CvAnalysis draft is no longer PENDING.
   */
  async submitCvImport(input: {
    userId: number;
    profileId: number;
    freelancerProfileId: number;
    analysisId: number;
    skills: Array<{
      skillId: number;
      skillName: string;
      proficiencyLevel: number;
    }>;
    experience: CvImportPayload['experience'];
    education: CvImportPayload['education'];
    projects: CvImportPayload['projects'];
    summary?: string | null;
    overwriteBio?: boolean;
  }) {
    return this.prisma.$transaction(async (transaction) => {
      const claimed = await transaction.cvAnalysis.updateMany({
        where: { id: input.analysisId, status: CvAnalysisStatus.PENDING },
        data: {
          status: CvAnalysisStatus.CONFIRMED,
          confirmedAt: new Date(),
        },
      });
      if (claimed.count === 0) return null;

      const profile = await transaction.profile.findUniqueOrThrow({
        where: { id: input.profileId },
        include: {
          freelancerProfile: {
            include: {
              skills: {
                where: { skill: { deletedAt: null } },
                include: { skill: { select: { name: true } } },
                orderBy: { skill: { name: 'asc' } },
              },
              portfolioItems: {
                where: { deletedAt: null },
                orderBy: { createdAt: 'desc' },
                select: { title: true, technologies: true },
              },
            },
          },
        },
      });

      const fp = profile.freelancerProfile;
      const existingExp = fp?.experience ?? [];
      const newExpLines = input.experience
        .map(formatExperienceLine)
        .filter((line) => line.length > 0);
      const mergedExperience = Array.from(
        new Set([...existingExp, ...newExpLines]),
      ).slice(0, 20);

      const existingEdu = fp?.education ?? [];
      const newEduLines = input.education
        .map(formatEducationLine)
        .filter((line) => line.length > 0);
      const mergedEducation = Array.from(
        new Set([...existingEdu, ...newEduLines]),
      ).slice(0, 20);

      const suggestedTitle =
        !fp?.title && input.experience.length > 0
          ? input.experience.find((e) => e.title?.trim())?.title?.trim() || null
          : null;
      const nextTitle = (suggestedTitle ?? fp?.title ?? null)?.slice(0, 255) ?? null;

      const rawSummary = (input.summary || '').trim();
      const nextBio =
        rawSummary && (input.overwriteBio || !profile.bio)
          ? rawSummary.slice(0, 5000)
          : profile.bio;

      const existingSkillLabels = (fp?.skills ?? []).map(
        (s) => `${s.skill.name} (${s.proficiencyLevel}/10)`,
      );
      const newSkillLabels = input.skills.map(
        (s) => `${s.skillName} (${s.proficiencyLevel}/10)`,
      );
      const mergedSkillLabels = Array.from(
        new Set([...existingSkillLabels, ...newSkillLabels]),
      );

      const existingProjectLabels = (fp?.portfolioItems ?? []).map((p) =>
        p.technologies.length
          ? `${p.title} (${p.technologies.join(', ')})`
          : p.title,
      );
      const newProjectLabels = input.projects.map((p) =>
        p.technologies.length
          ? `${p.name} (${p.technologies.join(', ')})`
          : p.name,
      );
      const mergedProjectLabels = Array.from(
        new Set([...existingProjectLabels, ...newProjectLabels]),
      );

      const currentData = {
        displayName: profile.displayName,
        title: fp?.title ?? null,
        bio: profile.bio,
        availabilityStatus: profile.availabilityStatus,
        education: existingEdu,
        certifications: fp?.certifications ?? [],
        languages: fp?.languages ?? [],
        experience: existingExp,
        skills: existingSkillLabels,
        projects: existingProjectLabels,
      };

      const cvImport: CvImportPayload = {
        analysisId: input.analysisId,
        freelancerProfileId: input.freelancerProfileId,
        skills: input.skills,
        experience: input.experience,
        education: input.education,
        projects: input.projects,
      };

      const proposedData = {
        ...currentData,
        title: nextTitle,
        bio: nextBio,
        education: mergedEducation,
        experience: mergedExperience,
        skills: mergedSkillLabels,
        projects: mergedProjectLabels,
        cvImport,
      };

      const pending = await transaction.profileRevision.findFirst({
        where: {
          userId: input.userId,
          profileType: ProfileRevisionType.FREELANCER,
          status: RevisionStatus.PENDING,
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true, proposedData: true },
      });

      let finalProposedData: Record<string, unknown> = proposedData;
      if (
        pending?.proposedData &&
        typeof pending.proposedData === 'object' &&
        !Array.isArray(pending.proposedData)
      ) {
        const prev = pending.proposedData as Partial<FreelancerProposal>;
        const prevCvImport = prev.cvImport ?? null;
        const mergedSkillsById = new Map<
          number,
          { skillId: number; skillName?: string; proficiencyLevel: number }
        >();
        for (const s of prevCvImport?.skills ?? []) {
          mergedSkillsById.set(s.skillId, s);
        }
        for (const s of cvImport.skills) {
          mergedSkillsById.set(s.skillId, s);
        }
        const mergedCvImport: CvImportPayload = prevCvImport
          ? {
              analysisId: cvImport.analysisId,
              freelancerProfileId: cvImport.freelancerProfileId,
              skills: Array.from(mergedSkillsById.values()).slice(0, 50),
              experience: [...prevCvImport.experience, ...cvImport.experience].slice(
                0,
                20,
              ),
              education: [...prevCvImport.education, ...cvImport.education].slice(
                0,
                10,
              ),
              projects: [...prevCvImport.projects, ...cvImport.projects].slice(
                0,
                20,
              ),
            }
          : cvImport;

        const prevExpLines = Array.isArray(prev.experience)
          ? prev.experience
          : [];
        const prevEduLines = Array.isArray(prev.education)
          ? prev.education
          : [];
        const prevSkillLabels = Array.isArray(prev.skills) ? prev.skills : [];
        const prevProjectLabels = Array.isArray(prev.projects)
          ? prev.projects
          : [];

        finalProposedData = {
          ...currentData,
          displayName: prev.displayName ?? currentData.displayName,
          availabilityStatus:
            prev.availabilityStatus ?? currentData.availabilityStatus,
          certifications: prev.certifications ?? currentData.certifications,
          languages: prev.languages ?? currentData.languages,
          title: prev.title || nextTitle,
          bio:
            rawSummary && (input.overwriteBio || !prev.bio)
              ? rawSummary.slice(0, 5000)
              : (prev.bio ?? nextBio),
          education: Array.from(
            new Set([...prevEduLines, ...mergedEducation]),
          ).slice(0, 20),
          experience: Array.from(
            new Set([...prevExpLines, ...mergedExperience]),
          ).slice(0, 20),
          skills: Array.from(
            new Set([...prevSkillLabels, ...mergedSkillLabels]),
          ),
          projects: Array.from(
            new Set([...prevProjectLabels, ...mergedProjectLabels]),
          ),
          cvImport: mergedCvImport,
        };
      }

      const revision = pending
        ? await transaction.profileRevision.update({
            where: { id: pending.id },
            data: {
              profileId: input.profileId,
              currentData: currentData as Prisma.InputJsonValue,
              proposedData: finalProposedData as Prisma.InputJsonValue,
              profileStrength: profile.profileCompletionPercent,
              adminId: null,
              reviewNotes: null,
              reviewedAt: null,
            },
            select: revisionSelect,
          })
        : await transaction.profileRevision.create({
            data: {
              userId: input.userId,
              profileId: input.profileId,
              profileType: ProfileRevisionType.FREELANCER,
              currentData: currentData as Prisma.InputJsonValue,
              proposedData: finalProposedData as Prisma.InputJsonValue,
              profileStrength: profile.profileCompletionPercent,
            },
            select: revisionSelect,
          });

      return {
        revision,
        profileCompletionPercent: profile.profileCompletionPercent,
      };
    });
  }

  findLatestForUser(userId: number, profileType: ProfileRevisionType) {
    return this.prisma.profileRevision.findFirst({
      where: { userId, profileType },
      orderBy: { createdAt: 'desc' },
      select: revisionSelect,
    });
  }

  async syncLowStrengthProfiles(threshold: number) {
    const candidates = await this.prisma.profile.findMany({
      where: {
        profileCompletionPercent: { lt: threshold },
        user: {
          deletedAt: null,
          isBanned: false,
          role: {
            deletedAt: null,
            name: {
              in: [RoleName.CLIENT, RoleName.FREELANCER, RoleName.EXPERT],
            },
          },
        },
      },
      include: {
        clientProfile: true,
        freelancerProfile: true,
        expertProfile: true,
        user: {
          select: {
            role: { select: { name: true } },
          },
        },
      },
    });

    await this.prisma.$transaction(async (transaction) => {
      for (const profile of candidates) {
        const primaryRole = profile.user.role?.name;
        const profileType =
          primaryRole === RoleName.CLIENT
            ? ProfileRevisionType.CLIENT
            : primaryRole === RoleName.FREELANCER
              ? ProfileRevisionType.FREELANCER
              : primaryRole === RoleName.EXPERT
                ? ProfileRevisionType.EXPERT
                : null;
        if (!profileType) continue;

        const existing = await transaction.profileRevision.findFirst({
          where: { userId: profile.userId, profileType },
          select: { id: true },
        });
        if (existing) continue;

        const snapshot =
          profileType === ProfileRevisionType.FREELANCER
            ? {
                displayName: profile.displayName,
                title: profile.freelancerProfile?.title ?? null,
                bio: profile.bio,
                availabilityStatus: profile.availabilityStatus,
                education: profile.freelancerProfile?.education ?? [],
                certifications: profile.freelancerProfile?.certifications ?? [],
                languages: profile.freelancerProfile?.languages ?? [],
              }
            : profileType === ProfileRevisionType.CLIENT
              ? {
                  displayName: profile.displayName,
                  bio: profile.bio,
                  companyName: profile.clientProfile?.companyName ?? null,
                  companyDescription:
                    profile.clientProfile?.companyDescription ?? null,
                  website: profile.clientProfile?.website ?? null,
                }
              : {
                  displayName: profile.displayName,
                  title: profile.expertProfile?.title ?? null,
                  bio: profile.bio,
                  expertise: profile.expertProfile?.expertise ?? [],
                  yearsOfExperience:
                    profile.expertProfile?.yearsOfExperience ?? null,
                  education: profile.expertProfile?.education ?? [],
                  certifications: profile.expertProfile?.certifications ?? [],
                  website: profile.expertProfile?.website ?? null,
                };

        await transaction.profileRevision.create({
          data: {
            userId: profile.userId,
            profileId: profile.id,
            profileType,
            profileStrength: profile.profileCompletionPercent,
            currentData: snapshot,
            proposedData: snapshot,
          },
        });
      }
    });
  }

  async findMany(params: {
    page: number;
    limit: number;
    status?: RevisionStatus;
    profileType?: ProfileRevisionType;
    search?: string;
  }) {
    const where: Prisma.ProfileRevisionWhereInput = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.profileType ? { profileType: params.profileType } : {}),
      ...(params.search
        ? {
            OR: [
              {
                user: {
                  email: {
                    contains: params.search,
                    mode: 'insensitive' as const,
                  },
                },
              },
              {
                user: {
                  profile: {
                    displayName: {
                      contains: params.search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const skip = (params.page - 1) * params.limit;
    const [revisions, total] = await this.prisma.$transaction([
      this.prisma.profileRevision.findMany({
        where,
        select: revisionSelect,
        skip,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.profileRevision.count({ where }),
    ]);
    return { revisions, total };
  }

  findById(id: number) {
    return this.prisma.profileRevision.findUnique({
      where: { id },
      select: revisionSelect,
    });
  }

  async review(
    id: number,
    adminId: number,
    status: typeof RevisionStatus.APPROVED | typeof RevisionStatus.REJECTED,
    reviewNotes: string | null,
    proposedData: FreelancerProposal | ClientProposal | ExpertProposal,
    profileType: ProfileRevisionType,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const claimed = await transaction.profileRevision.updateMany({
        where: { id, status: RevisionStatus.PENDING },
        data: { status, adminId, reviewNotes, reviewedAt: new Date() },
      });
      if (claimed.count === 0) return null;

      const revision = await transaction.profileRevision.findUniqueOrThrow({
        where: { id },
        select: { profileId: true, userId: true },
      });

      if (status === RevisionStatus.APPROVED) {
        if (profileType === ProfileRevisionType.FREELANCER) {
          const data = proposedData as FreelancerProposal;
          await transaction.profile.update({
            where: { id: revision.profileId },
            data: {
              displayName: data.displayName,
              bio: data.bio ?? null,
              availabilityStatus: data.availabilityStatus,
            },
          });
          const upsertedFp = await transaction.freelancerProfile.upsert({
            where: { profileId: revision.profileId },
            update: {
              title: data.title,
              education: data.education ?? [],
              certifications: data.certifications ?? [],
              languages: data.languages ?? [],
              experience:
                data.experience === undefined
                  ? undefined
                  : (data.experience ?? []),
            },
            create: {
              profileId: revision.profileId,
              title: data.title,
              education: data.education ?? [],
              certifications: data.certifications ?? [],
              languages: data.languages ?? [],
              experience: data.experience ?? [],
            },
            select: { id: true },
          });

          const cvImport = data.cvImport;
          if (cvImport) {
            const targetFpId = upsertedFp.id;
            if (cvImport.skills.length > 0) {
              await transaction.freelancerSkill.createMany({
                data: cvImport.skills.map((skill) => ({
                  freelancerProfileId: targetFpId,
                  skillId: skill.skillId,
                  proficiencyLevel: skill.proficiencyLevel,
                })),
                skipDuplicates: true,
              });
            }
            if (cvImport.experience.length > 0) {
              const existingExperiences =
                await transaction.freelancerExperience.findMany({
                  where: { freelancerProfileId: targetFpId },
                  select: {
                    title: true,
                    company: true,
                    startDate: true,
                    endDate: true,
                    isCurrent: true,
                  },
                });
              const expKey = (item: {
                title: string | null;
                company: string | null;
                startDate: string | null;
                endDate: string | null;
                isCurrent: boolean;
              }) =>
                [
                  (item.title ?? '').trim().toLowerCase(),
                  (item.company ?? '').trim().toLowerCase(),
                  (item.startDate ?? '').trim().toLowerCase(),
                  (item.endDate ?? '').trim().toLowerCase(),
                  item.isCurrent ? '1' : '0',
                ].join('|');
              const existingExpKeys = new Set(existingExperiences.map(expKey));
              const freshExperiences = cvImport.experience.filter((item) => {
                const key = expKey(item);
                if (existingExpKeys.has(key)) return false;
                existingExpKeys.add(key);
                return true;
              });
              if (freshExperiences.length > 0) {
                await transaction.freelancerExperience.createMany({
                  data: freshExperiences.map((experience) => ({
                    freelancerProfileId: targetFpId,
                    ...experience,
                    source: ProfileContentSource.CV_IMPORT,
                  })),
                });
              }
            }
            if (cvImport.education.length > 0) {
              const existingEducations =
                await transaction.freelancerEducation.findMany({
                  where: { freelancerProfileId: targetFpId },
                  select: {
                    degree: true,
                    school: true,
                    startYear: true,
                    endYear: true,
                  },
                });
              const eduKey = (item: {
                degree: string | null;
                school: string | null;
                startYear: number | null;
                endYear: number | null;
              }) =>
                [
                  (item.degree ?? '').trim().toLowerCase(),
                  (item.school ?? '').trim().toLowerCase(),
                  String(item.startYear ?? ''),
                  String(item.endYear ?? ''),
                ].join('|');
              const existingEduKeys = new Set(existingEducations.map(eduKey));
              const freshEducations = cvImport.education.filter((item) => {
                const key = eduKey(item);
                if (existingEduKeys.has(key)) return false;
                existingEduKeys.add(key);
                return true;
              });
              if (freshEducations.length > 0) {
                await transaction.freelancerEducation.createMany({
                  data: freshEducations.map((education) => ({
                    freelancerProfileId: targetFpId,
                    ...education,
                    source: ProfileContentSource.CV_IMPORT,
                  })),
                });
              }
            }
            if (cvImport.projects.length > 0) {
              const existingPortfolios =
                await transaction.portfolioItem.findMany({
                  where: { freelancerProfileId: targetFpId, deletedAt: null },
                  select: { title: true },
                });
              const existingProjectTitles = new Set(
                existingPortfolios.map((p) => p.title.trim().toLowerCase()),
              );
              const freshProjects = cvImport.projects.filter((project) => {
                const key = project.name.trim().toLowerCase();
                if (!key || existingProjectTitles.has(key)) return false;
                existingProjectTitles.add(key);
                return true;
              });
              if (freshProjects.length > 0) {
                await transaction.portfolioItem.createMany({
                  data: freshProjects.map((project) => ({
                    freelancerProfileId: targetFpId,
                    title: project.name,
                    technologies: project.technologies,
                    description: project.description,
                    source: ProfileContentSource.CV_IMPORT,
                  })),
                });
              }
            }
          }
        } else if (profileType === ProfileRevisionType.CLIENT) {
          const data = proposedData as ClientProposal;
          await transaction.profile.update({
            where: { id: revision.profileId },
            data: {
              displayName: data.displayName,
              bio: data.bio ?? null,
            },
          });
          await transaction.clientProfile.upsert({
            where: { profileId: revision.profileId },
            update: {
              companyName: data.companyName,
              companyDescription: data.companyDescription ?? null,
              website: data.website ?? null,
            },
            create: {
              profileId: revision.profileId,
              companyName: data.companyName,
              companyDescription: data.companyDescription ?? null,
              website: data.website ?? null,
            },
          });
        } else {
          const data = proposedData as ExpertProposal;
          await transaction.profile.update({
            where: { id: revision.profileId },
            data: {
              displayName: data.displayName,
              bio: data.bio ?? null,
            },
          });
          await transaction.expert.upsert({
            where: { profileId: revision.profileId },
            update: {
              isActive: true,
              title: data.title,
              expertise: data.expertise ?? [],
              yearsOfExperience: data.yearsOfExperience ?? 0,
              education: data.education ?? [],
              certifications: data.certifications ?? [],
              website: data.website || null,
            },
            create: {
              isActive: true,
              profileId: revision.profileId,
              title: data.title,
              expertise: data.expertise ?? [],
              yearsOfExperience: data.yearsOfExperience ?? 0,
              education: data.education ?? [],
              certifications: data.certifications ?? [],
              website: data.website || null,
            },
          });
        }

        const updatedProfile = await transaction.profile.findUniqueOrThrow({
          where: { id: revision.profileId },
          include: {
            clientProfile: true,
            expertProfile: true,
            freelancerProfile: {
              include: {
                _count: {
                  select: {
                    skills: true,
                    portfolioItems: { where: { deletedAt: null } },
                  },
                },
              },
            },
          },
        });
        const profileCompletionPercent =
          profileType === ProfileRevisionType.FREELANCER
            ? calculateFreelancerProfileStrength({
                displayName: updatedProfile.displayName,
                bio: updatedProfile.bio,
                title: updatedProfile.freelancerProfile?.title,
                education: updatedProfile.freelancerProfile?.education,
                certifications:
                  updatedProfile.freelancerProfile?.certifications,
                skillCount:
                  updatedProfile.freelancerProfile?._count.skills ?? 0,
                portfolioCount:
                  updatedProfile.freelancerProfile?._count.portfolioItems ?? 0,
              })
            : profileType === ProfileRevisionType.CLIENT
              ? calculateClientProfileStrength({
                  displayName: updatedProfile.displayName,
                  bio: updatedProfile.bio,
                  companyName: updatedProfile.clientProfile?.companyName,
                  companyDescription:
                    updatedProfile.clientProfile?.companyDescription,
                  website: updatedProfile.clientProfile?.website,
                })
              : calculateExpertProfileStrength({
                  displayName: updatedProfile.displayName,
                  bio: updatedProfile.bio,
                  title: updatedProfile.expertProfile?.title,
                  expertise: updatedProfile.expertProfile?.expertise,
                  yearsOfExperience:
                    updatedProfile.expertProfile?.yearsOfExperience,
                  education: updatedProfile.expertProfile?.education,
                  certifications: updatedProfile.expertProfile?.certifications,
                  website: updatedProfile.expertProfile?.website,
                });
        await transaction.profile.update({
          where: { id: revision.profileId },
          data: { profileCompletionPercent },
        });
      }

      const approved = status === RevisionStatus.APPROVED;
      const notification = await transaction.notification.create({
        data: {
          userId: revision.userId,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: approved
            ? 'Profile update approved'
            : 'Profile update rejected',
          message: approved
            ? 'Your reviewed profile changes are now visible.'
            : `Your profile changes were not approved.${reviewNotes ? ` Reason: ${reviewNotes}` : ''}`,
          data: {
            href:
              profileType === ProfileRevisionType.CLIENT
                ? '/client/profile'
                : profileType === ProfileRevisionType.FREELANCER
                  ? '/freelancer/profile'
                  : '/expert/profile',
            profileRevisionId: id,
            kind: approved ? 'PROFILE_APPROVED' : 'PROFILE_REJECTED',
            reviewNotes: reviewNotes ?? '',
          },
        },
      });

      const updatedRevision = await transaction.profileRevision.findUnique({
        where: { id },
        select: revisionSelect,
      });

      return { updatedRevision, notification };
    }).then((result) => {
      if (!result) return null;
      const { updatedRevision, notification } = result;
      if (notification) {
        this.realtime?.emit(notification.userId, {
          id: notification.id,
          userId: notification.userId,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          data: notification.data,
          isRead: notification.isRead,
          createdAt: notification.createdAt,
        });
      }
      return updatedRevision;
    });
  }
}
