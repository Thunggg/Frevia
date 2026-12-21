import { Injectable, Optional } from '@nestjs/common';
import { Prisma, ProfileRevisionType, RevisionStatus } from '@prisma/client';
import {
  ProfileMessage,
  ProfileRevisionAdminFilterType,
  RoleName,
  UpdateClientProfileSchema,
  UpdateClientProfileType,
  UpdateFreelancerProfileSchema,
  UpdateFreelancerProfileType,
  UpdateGeneralProfileType,
  UpdateExpertProfileSchema,
  UpdateExpertProfileType,
} from '@shared/types';
import { z } from 'zod';
import {
  ProfileRevisionAlreadyReviewedException,
  ProfileRevisionNotFoundException,
} from './profile-revision.error';
import { CacheService } from '../../shared/services/cache.service';
import { AUTH_ME_CACHE_PREFIX } from '../auth/auth.service';
import { EmbeddingOutboxService } from '../recommendations/embedding-outbox.service';
import {
  type CvImportPayload,
  ProfileRevisionRepository,
} from './profile-revision.repo';

const CvImportProposalSchema = z.object({
  analysisId: z.number().int().positive(),
  freelancerProfileId: z.number().int().positive(),
  skills: z
    .array(
      z.object({
        skillId: z.number().int().positive(),
        skillName: z.string().trim().max(100).optional(),
        proficiencyLevel: z.number().int().min(1).max(10),
      }),
    )
    .max(50),
  experience: z
    .array(
      z.object({
        title: z.string().max(150).nullable(),
        company: z.string().max(150).nullable(),
        startDate: z.string().max(10).nullable(),
        endDate: z.string().max(10).nullable(),
        isCurrent: z.boolean(),
        description: z.string().max(1000).nullable(),
      }),
    )
    .max(20),
  education: z
    .array(
      z.object({
        degree: z.string().max(150).nullable(),
        school: z.string().max(150).nullable(),
        startYear: z.number().int().min(1950).max(2100).nullable(),
        endYear: z.number().int().min(1950).max(2100).nullable(),
        description: z.string().max(1000).nullable(),
      }),
    )
    .max(10),
  projects: z
    .array(
      z.object({
        name: z.string().min(1).max(150),
        technologies: z.array(z.string().max(60)).max(30),
        description: z.string().max(1000).nullable(),
      }),
    )
    .max(20),
});

@Injectable()
export class ProfileRevisionService {
  static readonly MANUAL_REVIEW_STRENGTH_THRESHOLD = 20;

  constructor(
    private readonly repository: ProfileRevisionRepository,
    @Optional() private readonly cacheService?: CacheService,
    @Optional() private readonly embeddingOutbox?: EmbeddingOutboxService,
  ) {}

  requiresManualReview(profileStrength: number) {
    return (
      profileStrength < ProfileRevisionService.MANUAL_REVIEW_STRENGTH_THRESHOLD
    );
  }

  directUpdateResult(profileStrength: number) {
    return {
      message: ProfileMessage.PROFILE_UPDATED,
      reviewRequired: false,
      profileStrength,
      revision: null,
    };
  }

  async submitFreelancer(
    userId: number,
    profileId: number,
    proposedData: UpdateFreelancerProfileType,
    profileStrength: number,
  ) {
    return this.submit(
      userId,
      profileId,
      ProfileRevisionType.FREELANCER,
      proposedData,
      profileStrength,
    );
  }

  async submitClient(
    userId: number,
    profileId: number,
    proposedData: UpdateClientProfileType,
    profileStrength: number,
  ) {
    return this.submit(
      userId,
      profileId,
      ProfileRevisionType.CLIENT,
      proposedData,
      profileStrength,
    );
  }

  async submitExpert(
    userId: number,
    profileId: number,
    proposedData: UpdateExpertProfileType,
    profileStrength: number,
  ) {
    return this.submit(
      userId,
      profileId,
      ProfileRevisionType.EXPERT,
      proposedData,
      profileStrength,
    );
  }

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
    return this.repository.submitCvImport(input);
  }

  async submitGeneral(
    userId: number,
    profileId: number,
    primaryRole: string,
    proposedData: UpdateGeneralProfileType,
    profileStrength: number,
  ) {
    const profileType =
      primaryRole === RoleName.CLIENT
        ? ProfileRevisionType.CLIENT
        : ProfileRevisionType.FREELANCER;
    return this.submit(
      userId,
      profileId,
      profileType,
      proposedData,
      profileStrength,
    );
  }

  private async submit(
    userId: number,
    profileId: number,
    profileType: ProfileRevisionType,
    proposedData:
      | UpdateFreelancerProfileType
      | UpdateClientProfileType
      | UpdateExpertProfileType
      | UpdateGeneralProfileType,
    profileStrength: number,
  ) {
    const profile = await this.repository.findProfileForSnapshot(
      userId,
      profileId,
    );
    if (!profile) throw ProfileRevisionNotFoundException();

    const currentData =
      profileType === ProfileRevisionType.FREELANCER
        ? {
            displayName: profile.displayName,
            title: profile.freelancerProfile?.title ?? null,
            bio: profile.bio,
            availabilityStatus: profile.availabilityStatus,
            education: profile.freelancerProfile?.education ?? [],
            certifications: profile.freelancerProfile?.certifications ?? [],
            languages: profile.freelancerProfile?.languages ?? [],
            experience: profile.freelancerProfile?.experience ?? [],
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

    const revision = await this.repository.submit(
      userId,
      profileId,
      profileType,
      currentData as Prisma.InputJsonValue,
      { ...currentData, ...proposedData } as Prisma.InputJsonValue,
      profileStrength,
    );
    return {
      message: ProfileMessage.PROFILE_REVISION_SUBMITTED,
      reviewRequired: true,
      profileStrength,
      revision,
    };
  }

  async latestForUser(userId: number, profileType: ProfileRevisionType) {
    return {
      revision: await this.repository.findLatestForUser(userId, profileType),
    };
  }

  async list(filter: ProfileRevisionAdminFilterType) {
    await this.repository.syncLowStrengthProfiles(
      ProfileRevisionService.MANUAL_REVIEW_STRENGTH_THRESHOLD,
    );
    const result = await this.repository.findMany({
      page: filter.page,
      limit: filter.limit,
      status: filter.status as RevisionStatus | undefined,
      profileType: filter.profileType as ProfileRevisionType | undefined,
      search: filter.search || undefined,
    });
    return {
      revisions: result.revisions,
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / filter.limit),
      },
    };
  }

  async detail(id: number) {
    const revision = await this.repository.findById(id);
    if (!revision) throw ProfileRevisionNotFoundException();
    return revision;
  }

  async approve(id: number, adminId: number, reviewNotes?: string | null) {
    return this.review(
      id,
      adminId,
      RevisionStatus.APPROVED,
      reviewNotes?.trim() || null,
    );
  }

  async reject(id: number, adminId: number, reviewNotes: string) {
    return this.review(
      id,
      adminId,
      RevisionStatus.REJECTED,
      reviewNotes.trim(),
    );
  }

  private async review(
    id: number,
    adminId: number,
    status: typeof RevisionStatus.APPROVED | typeof RevisionStatus.REJECTED,
    reviewNotes: string | null,
  ) {
    const revision = await this.repository.findById(id);
    if (!revision) throw ProfileRevisionNotFoundException();
    if (revision.status !== RevisionStatus.PENDING) {
      throw ProfileRevisionAlreadyReviewedException();
    }

    const proposedData =
      revision.profileType === ProfileRevisionType.FREELANCER
        ? UpdateFreelancerProfileSchema.extend({
            displayName: z.string().trim().min(1).max(255).nullable(),
            title: z.string().trim().max(255).nullable(),
            skills: z.array(z.string()).nullable().optional(),
            projects: z.array(z.string()).nullable().optional(),
            cvImport: CvImportProposalSchema.nullable().optional(),
          }).parse(revision.proposedData)
        : revision.profileType === ProfileRevisionType.CLIENT
          ? UpdateClientProfileSchema.extend({
              displayName: z.string().trim().min(1).max(255).nullable(),
              bio: z.string().trim().max(5000).nullable().optional(),
              companyName: z.string().trim().min(1).max(255).nullable(),
            }).parse(revision.proposedData)
          : UpdateExpertProfileSchema.extend({
              displayName: z.string().trim().min(1).max(255).nullable(),
              title: z.string().trim().max(255).nullable(),
            }).parse(revision.proposedData);

    const reviewed = await this.repository.review(
      id,
      adminId,
      status,
      reviewNotes,
      proposedData,
      revision.profileType,
    );
    if (!reviewed) throw ProfileRevisionAlreadyReviewedException();
    if (status === RevisionStatus.APPROVED) {
      this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${revision.userId}`);
      if (
        revision.profileType === ProfileRevisionType.FREELANCER &&
        this.embeddingOutbox
      ) {
        const snapshot = await this.repository
          .findProfileForSnapshot(revision.userId, revision.profileId)
          .catch(() => null);
        const freelancerProfileId = snapshot?.freelancerProfile?.id;
        if (freelancerProfileId) {
          await this.embeddingOutbox
            .enqueueAndProcess({
              eventType: 'UPSERT',
              documentType: 'CV',
              documentId: freelancerProfileId,
            })
            .catch(() => undefined);
        }
      }
    }
    return reviewed;
  }
}
