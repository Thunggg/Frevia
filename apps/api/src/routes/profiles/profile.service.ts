import { Injectable, Logger, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ProfileMessage,
  RoleName,
  type AddFreelancerSkillType,
  type CvAnalysisConfirmType,
  type CvAnalysisDraftType,
  type CvAnalysisPayloadType,
  type CvSourceType,
  type UpdateFreelancerProfileType,
} from '@shared/types';
import { randomUUID } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'path';
import {
  AiCvAnalyzerService,
  type AiCvAnalysis,
  type AiCvSource,
} from '../../shared/services/ai-cv-analyzer.service';
import { CacheService } from '../../shared/services/cache.service';
import { CloudinaryService } from '../../shared/services/cloudinary.service';
import { AUTH_ME_CACHE_PREFIX } from '../auth/auth.service';
import { SkillResolverService } from '../../shared/services/skill-resolver.service';
import { ProfileRevisionService } from '../profile-revisions/profile-revision.service';
import { EmbeddingOutboxService } from '../recommendations/embedding-outbox.service';
import {
  CvAiUnavailableException,
  CvAnalysisNotFoundException,
  CvAnalysisNotPendingException,
  CvAnalysisStaleException,
  CvEncryptedException,
  CvFileInvalidException,
  CvFileRequiredException,
  CvFileTooLargeException,
  CvFileTypeException,
  CvNotFoundException,
  CvTextEmptyException,
  FreelancerProfileNotFoundException,
  FreelancerSkillDuplicateException,
  FreelancerSkillNotFoundException,
  ProfileForbiddenException,
  SkillForbiddenException,
} from './profile.error';
import { ProfileRepository } from './profile.repo';

const CV_SOURCE_MAP: Record<AiCvSource, CvSourceType> = {
  pdf_text: 'PDF_TEXT',
  pdf_ocr: 'PDF_OCR',
  docx: 'DOCX',
  doc: 'DOC',
};

@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);
  private readonly activeCvParseJobs = new Map<
    number,
    { jobId: string; cvUrl: string; startedAt: number }
  >();

  constructor(
    private readonly profileRepository: ProfileRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly aiCvAnalyzer: AiCvAnalyzerService,
    private readonly skillResolver: SkillResolverService,
    private readonly profileRevisionService: ProfileRevisionService,
    private readonly embeddingOutbox: EmbeddingOutboxService,
    @Optional() private readonly cacheService?: CacheService,
  ) {}

  private async getOwnedFreelancerProfile(profileId: number, userId: number) {
    const profile =
      await this.profileRepository.findFreelancerProfileById(profileId);
    if (!profile || profile.user?.role?.name !== RoleName.FREELANCER) {
      throw FreelancerProfileNotFoundException();
    }
    if (profile.userId !== userId) throw ProfileForbiddenException();
    return profile;
  }

  async uploadCv(
    profileId: number,
    userId: number,
    file?: Express.Multer.File,
  ) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    if (!file) throw CvFileRequiredException();
    if (file.size > 10 * 1024 * 1024) throw CvFileTooLargeException();
    if (file.mimetype !== 'application/pdf') throw CvFileTypeException();
    // Một số PDF hợp lệ có byte dẫn (BOM/whitespace) trước header, nên tìm
    // chữ ký `%PDF-` trong 1 KB đầu thay vì bắt buộc đúng 5 byte đầu tiên.
    const isPdf = file.buffer.subarray(0, 1024).includes('%PDF-');
    if (!isPdf) throw CvFileInvalidException();

    let cvUrl: string;
    let cvPublicId: string | null = null;
    if (this.cloudinary.isConfigured()) {
      const uploaded = await this.cloudinary.uploadFile(
        file,
        `frevia/cvs/${userId}`,
      );
      cvUrl = uploaded.secure_url;
      cvPublicId = uploaded.public_id ?? null;
    } else {
      const relativePath = join('cvs', String(userId), `${randomUUID()}.pdf`);
      const absolutePath = join(process.cwd(), 'uploads', relativePath);
      await mkdir(dirname(absolutePath), { recursive: true });
      await writeFile(absolutePath, file.buffer);
      cvUrl = `local://${relativePath.replace(/\\/g, '/')}`;
    }
    const cv = await this.profileRepository.updateCv(profile.id, {
      cvUrl,
      cvFileName: file.originalname,
      cvPublicId,
    });
    // Invalidate any previous in-flight CV parse job when the CV is uploaded or replaced
    this.activeCvParseJobs.delete(profileId);
    const { freelancerProfile } = profile;
    if (freelancerProfile?.cvPublicId) {
      await this.cloudinary
        .deleteFile(freelancerProfile.cvPublicId)
        .catch(() => undefined);
    } else if (freelancerProfile?.cvUrl?.startsWith('local://')) {
      const oldPath = this.resolveLocalCvPath(freelancerProfile.cvUrl);
      if (oldPath) await unlink(oldPath).catch(() => undefined);
    }
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: profile.id,
    });
    return {
      cvUrl: cv.cvUrl?.startsWith('local://')
        ? `/api/backend/profiles/${profile.id}/cv/file`
        : cv.cvUrl,
      cvFileName: cv.cvFileName,
    };
  }

  async deleteCv(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    const cvUrl = cv?.cvUrl;
    if (!cvUrl) throw CvNotFoundException();

    if (cv?.cvPublicId) {
      await this.cloudinary.deleteFile(cv.cvPublicId).catch(() => undefined);
    } else if (cvUrl.startsWith('local://')) {
      const absolutePath = this.resolveLocalCvPath(cvUrl);
      if (absolutePath) await unlink(absolutePath).catch(() => undefined);
    }

    await this.profileRepository.clearCv(profile.id);
    this.activeCvParseJobs.delete(profileId);
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'DELETE',
      documentType: 'CV',
      documentId: profile.id,
    });
    return { message: 'CV deleted successfully.' };
  }

  async getCvFile(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    const cvUrl = cv?.cvUrl;
    if (!cvUrl) throw CvNotFoundException();
    if (!cvUrl.startsWith('local://')) {
      return { remoteUrl: cvUrl, fileName: cv.cvFileName ?? 'cv.pdf' };
    }
    const absolutePath = this.resolveLocalCvPath(cvUrl);
    if (!absolutePath) throw CvNotFoundException();
    return { absolutePath, fileName: cv.cvFileName ?? 'cv.pdf' };
  }

  async analyzeCv(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    const cvUrl = cv?.cvUrl;
    if (!cvUrl || !cv) throw CvNotFoundException();

    this.logger.log(
      `analyzeCv: profileId=${profileId}, userId=${userId}, cvUrl=${cvUrl}, cvFileName=${cv.cvFileName}`,
    );
    const { buffer, fileName } = await this.readCvBytes(
      cvUrl,
      cv.cvFileName ?? 'cv.pdf',
    );
    this.logger.log(
      `analyzeCv: readCvBytes loaded ${buffer.length} bytes for ${fileName}`,
    );

    let analysis: AiCvAnalysis;
    try {
      analysis = await this.aiCvAnalyzer.analyze(buffer, fileName);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to analyze CV for profile ${profileId}: ${errMsg}`,
      );
      if (errMsg.includes('CV_TEXT_EMPTY')) {
        throw CvTextEmptyException();
      }
      if (errMsg.includes('CV_ENCRYPTED')) {
        throw CvEncryptedException();
      }
      if (errMsg.includes('CV_FILE_INVALID')) {
        throw CvFileInvalidException();
      }
      if (errMsg.includes('CV_FILE_TOO_LARGE')) {
        throw CvFileTooLargeException();
      }
      if (errMsg.includes('AI_FEATURE_DISABLED')) {
        throw CvAiUnavailableException(
          'AI CV analysis is temporarily disabled by an administrator.',
        );
      }
      throw CvAiUnavailableException();
    }

    const suggestedNames = analysis.skills.map((skill) => skill.name);
    const entries =
      await this.skillResolver.resolveSkillEntries(suggestedNames);
    const proficiencyByOriginal = new Map<string, number | null>();
    for (const skill of analysis.skills) {
      proficiencyByOriginal.set(
        skill.name.trim().toLowerCase(),
        skill.proficiencyLevel,
      );
    }

    const existingSkills =
      await this.profileRepository.findSkillsByProfileId(profileId);
    const existingByName = new Set<string>();
    for (const existing of existingSkills) {
      existingByName.add(existing.skill.name.trim().toLowerCase());
    }

    const suggestions: {
      skillName: string;
      proficiencyLevel: number | null;
    }[] = [];
    const seen = new Set<string>();
    for (const entry of entries) {
      const targetName = entry.skill?.name ?? entry.name;
      const key = targetName.trim().toLowerCase();
      if (seen.has(key) || existingByName.has(key)) continue;
      seen.add(key);
      suggestions.push({
        skillName: targetName,
        proficiencyLevel:
          proficiencyByOriginal.get(entry.name.trim().toLowerCase()) ?? null,
      });
    }

    const row = await this.persistCvAnalysisDraft(cv, cvUrl, analysis);

    return {
      suggestions,
      analysis: this.toCvAnalysisDraft(row, cvUrl),
    };
  }

  /**
   * UC-07.07 (Background): Enqueue CV parsing into PostgreSQL `ai.processing_jobs`
   * so extraction runs to completion even if the freelancer closes the tab/browser,
   * then automatically persists a PENDING `CvAnalysis` draft waiting for review.
   */
  async enqueueAnalyzeCv(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    const cvUrl = cv?.cvUrl;
    if (!cvUrl || !cv) throw CvNotFoundException();

    const existing = this.activeCvParseJobs.get(profileId);
    if (
      existing &&
      existing.cvUrl === cvUrl &&
      Date.now() - existing.startedAt < 300_000
    ) {
      return {
        jobId: existing.jobId,
        status: 'PROCESSING',
        deduplicated: true,
        resumed: true,
      };
    }

    const { buffer, fileName } = await this.readCvBytes(
      cvUrl,
      cv.cvFileName ?? 'cv.pdf',
    );

    let created: { jobId: string; status: string; deduplicated: boolean };
    try {
      created = await this.aiCvAnalyzer.enqueueParseJob(buffer, fileName, {
        profileId,
        userId,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to enqueue CV parse job for profile ${profileId}: ${errMsg}`,
      );
      if (errMsg.includes('CV_TEXT_EMPTY')) throw CvTextEmptyException();
      if (errMsg.includes('CV_ENCRYPTED')) throw CvEncryptedException();
      if (errMsg.includes('CV_FILE_INVALID')) throw CvFileInvalidException();
      if (errMsg.includes('CV_FILE_TOO_LARGE')) throw CvFileTooLargeException();
      if (errMsg.includes('AI_FEATURE_DISABLED')) {
        throw CvAiUnavailableException(
          'AI CV analysis is temporarily disabled by an administrator.',
        );
      }
      throw CvAiUnavailableException();
    }

    const entry = { jobId: created.jobId, cvUrl, startedAt: Date.now() };
    this.activeCvParseJobs.set(profileId, entry);
    void this.watchCvParseAndPersistDraft(profileId, cv, cvUrl, created.jobId);

    return {
      jobId: created.jobId,
      status: created.status,
      deduplicated: created.deduplicated,
      resumed: created.deduplicated,
    };
  }

  private async persistCvAnalysisDraft(
    cv: {
      id: number;
      cvFileName: string | null;
      cvUploadedAt: Date | null;
    },
    cvUrl: string,
    analysis: AiCvAnalysis,
  ) {
    const payload: CvAnalysisPayloadType = {
      skills: analysis.skills,
      experience: analysis.experience,
      education: analysis.education,
      projects: analysis.projects,
      summary: analysis.summary,
    };

    return this.profileRepository.createCvAnalysis({
      freelancerProfileId: cv.id,
      cvUrl,
      cvFileName: cv.cvFileName,
      cvUploadedAt: cv.cvUploadedAt,
      source: CV_SOURCE_MAP[analysis.meta.source],
      pages: analysis.meta.pages,
      chars: analysis.meta.chars,
      truncated: analysis.meta.truncated,
      ocrUsed: analysis.meta.ocrUsed,
      model: analysis.meta.model,
      durationMs: analysis.meta.durationMs,
      warnings: analysis.meta.warnings,
      payload,
    });
  }

  private async watchCvParseAndPersistDraft(
    profileId: number,
    cv: {
      id: number;
      cvFileName: string | null;
      cvUploadedAt: Date | null;
    },
    cvUrl: string,
    jobId: string,
  ): Promise<void> {
    const deadline = Date.now() + 300_000;
    try {
      while (Date.now() < deadline) {
        let statusRes: Awaited<
          ReturnType<AiCvAnalyzerService['getParseJobStatus']>
        > | null = null;
        try {
          statusRes = await this.aiCvAnalyzer.getParseJobStatus(jobId);
        } catch {
          // transient poll failure; retry
        }
        if (statusRes?.status === 'READY') {
          // Only persist if this job is still the active parse job for the profile
          // (skip if the user replaced or deleted their CV while parsing was running).
          const current = this.activeCvParseJobs.get(profileId);
          if (current?.jobId === jobId && statusRes.analysis) {
            try {
              await this.persistCvAnalysisDraft(cv, cvUrl, statusRes.analysis);
              this.logger.log(
                `Saved background CV analysis draft for profile ${profileId} (job=${jobId})`,
              );
            } catch (err) {
              this.logger.error(
                `Failed saving background CV draft for profile ${profileId}: ${
                  err instanceof Error ? err.message : err
                }`,
              );
            }
          }
          return;
        }
        if (
          statusRes?.status === 'FAILED' ||
          statusRes?.status === 'CANCELLED'
        ) {
          return;
        }
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, 1_500);
          t.unref?.();
        });
      }
    } finally {
      const cur = this.activeCvParseJobs.get(profileId);
      if (cur?.jobId === jobId) {
        this.activeCvParseJobs.delete(profileId);
      }
    }
  }

  async getCvAnalysis(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    if (!cv) throw CvAnalysisNotFoundException();

    const row = await this.profileRepository.findPendingCvAnalysis(cv.id);
    if (!row) throw CvAnalysisNotFoundException();
    return this.toCvAnalysisDraft(row, cv.cvUrl);
  }

  async confirmCvAnalysis(
    profileId: number,
    userId: number,
    analysisId: number,
    dto: CvAnalysisConfirmType,
  ) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const analysis =
      await this.profileRepository.findCvAnalysisById(analysisId);
    if (
      !analysis ||
      analysis.freelancerProfile.id !== profile.freelancerProfile?.id
    ) {
      throw CvAnalysisNotFoundException();
    }
    if (analysis.freelancerProfile.profile.userId !== userId) {
      throw ProfileForbiddenException();
    }
    if (analysis.status !== 'PENDING') {
      throw CvAnalysisNotPendingException();
    }
    if (
      analysis.cvUrl &&
      profile.freelancerProfile?.cvUrl &&
      analysis.cvUrl !== profile.freelancerProfile.cvUrl
    ) {
      throw CvAnalysisStaleException();
    }

    const existingSkills =
      await this.profileRepository.findSkillsByProfileId(profileId);
    const existingSkillIds = new Set(
      existingSkills.map((skill) => skill.skillId),
    );

    const resolvedSkills: { skillId: number; proficiencyLevel: number }[] = [];
    const seenSkillIds = new Set<number>();
    for (const skill of dto.skills ?? []) {
      const catalog = await this.profileRepository.findOrCreateCatalogSkill(
        skill.skillName,
      );
      if (existingSkillIds.has(catalog.id) || seenSkillIds.has(catalog.id)) {
        continue;
      }
      seenSkillIds.add(catalog.id);
      resolvedSkills.push({
        skillId: catalog.id,
        proficiencyLevel: skill.proficiencyLevel,
      });
    }

    const experience = (dto.experience ?? [])
      .filter((item) =>
        Boolean(
          item.title ||
          item.company ||
          item.startDate ||
          item.endDate ||
          item.description,
        ),
      )
      .map((item) => ({
        title: item.title,
        company: item.company,
        startDate: item.startDate,
        endDate: item.endDate,
        isCurrent: item.isCurrent,
        description: item.description,
      }));

    const education = (dto.education ?? [])
      .filter((item) =>
        Boolean(
          item.degree ||
          item.school ||
          item.startYear !== null ||
          item.endYear !== null ||
          item.description,
        ),
      )
      .map((item) => ({
        degree: item.degree,
        school: item.school,
        startYear: item.startYear,
        endYear: item.endYear,
        description: item.description,
      }));

    const projects = (dto.projects ?? []).map((item) => ({
      name: item.name,
      technologies: item.technologies,
      description: item.description,
    }));

    const rawPayload = analysis.payload as Record<string, unknown> | null;
    const summary =
      typeof rawPayload?.summary === 'string' ? rawPayload.summary : undefined;

    const result = await this.profileRepository.confirmCvAnalysis({
      analysisId,
      freelancerProfileId: analysis.freelancerProfile.id,
      skills: resolvedSkills,
      experience,
      education,
      projects,
      ...(summary !== undefined ? { summary } : {}),
    });
    if (!result) throw CvAnalysisNotPendingException();

    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: profile.id,
    });

    return {
      message: ProfileMessage.CV_ANALYSIS_CONFIRMED,
      status: 'CONFIRMED' as const,
      counts: {
        skills: resolvedSkills.length,
        experience: experience.length,
        education: education.length,
        projects: projects.length,
      },
      profileCompletionPercent: result.profileCompletionPercent,
    };
  }

  async discardCvAnalysis(
    profileId: number,
    userId: number,
    analysisId: number,
  ) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const analysis =
      await this.profileRepository.findCvAnalysisById(analysisId);
    if (
      !analysis ||
      analysis.freelancerProfile.id !== profile.freelancerProfile?.id
    ) {
      throw CvAnalysisNotFoundException();
    }
    if (analysis.freelancerProfile.profile.userId !== userId) {
      throw ProfileForbiddenException();
    }

    const discarded =
      await this.profileRepository.discardCvAnalysis(analysisId);
    if (!discarded) throw CvAnalysisNotPendingException();

    return {
      message: ProfileMessage.CV_ANALYSIS_DISCARDED,
      status: 'DISCARDED' as const,
    };
  }

  private toCvAnalysisDraft(
    row: {
      id: number;
      status: string;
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
      createdAt: Date;
      updatedAt: Date;
    },
    currentCvUrl: string | null | undefined,
  ): CvAnalysisDraftType {
    return {
      id: row.id,
      status: row.status as CvAnalysisDraftType['status'],
      cvFileName: row.cvFileName,
      cvUploadedAt: row.cvUploadedAt,
      isStale: Boolean(row.cvUrl && currentCvUrl && row.cvUrl !== currentCvUrl),
      payload: row.payload as CvAnalysisPayloadType,
      meta: {
        source: row.source,
        pages: row.pages,
        chars: row.chars,
        truncated: row.truncated,
        ocrUsed: row.ocrUsed,
        model: row.model,
        durationMs: row.durationMs,
        warnings: row.warnings,
      },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private resolveLocalCvPath(cvUrl: string): string | null {
    const uploadsRoot = resolve(process.cwd(), 'uploads');
    const absolutePath = resolve(uploadsRoot, cvUrl.slice('local://'.length));
    const pathFromRoot = relative(uploadsRoot, absolutePath);
    if (pathFromRoot.startsWith('..') || isAbsolute(pathFromRoot)) {
      return null;
    }
    return absolutePath;
  }

  private async readCvBytes(
    cvUrl: string,
    fileName: string,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    if (cvUrl.startsWith('local://')) {
      const absolutePath = this.resolveLocalCvPath(cvUrl);
      if (!absolutePath) throw CvNotFoundException();
      const buffer = await readFile(absolutePath);
      return { buffer, fileName };
    }

    let response: Response;
    try {
      response = await fetch(cvUrl);
    } catch {
      throw CvNotFoundException();
    }
    if (!response.ok) throw CvNotFoundException();
    const buffer = Buffer.from(await response.arrayBuffer());
    return { buffer, fileName };
  }

  private isPublicFreelancerProfile(
    profile: {
      user?: {
        role?: { name?: string | null } | null;
        userRoles?: Array<{ role?: { name?: string | null } | null }>;
      } | null;
    } | null,
  ) {
    if (!profile) return false;
    return (
      profile.user?.role?.name === RoleName.FREELANCER ||
      profile.user?.userRoles?.some(
        (assignment) => assignment.role?.name === RoleName.FREELANCER,
      ) === true
    );
  }

  async viewProfile(profileId: number, lookupBy?: 'auto' | 'user') {
    const profile =
      lookupBy === 'user'
        ? await this.profileRepository.findFreelancerProfileById(
            profileId,
            'user',
          )
        : await this.profileRepository.findFreelancerProfileById(profileId);
    if (!this.isPublicFreelancerProfile(profile)) {
      throw FreelancerProfileNotFoundException();
    }
    return profile;
  }

  async updateProfile(
    profileId: number,
    currentUserId: number,
    dto: UpdateFreelancerProfileType,
  ) {
    const profile =
      await this.profileRepository.findFreelancerProfileById(profileId);
    if (!profile || profile.user?.role?.name !== RoleName.FREELANCER) {
      throw FreelancerProfileNotFoundException();
    }

    if (profile.userId !== currentUserId) {
      throw ProfileForbiddenException();
    }

    const update = {
      displayName: dto.displayName,
      title: dto.title,
      bio: dto.bio === undefined ? profile.bio : dto.bio,
      availabilityStatus: dto.availabilityStatus,
      education:
        dto.education === undefined
          ? profile.freelancerProfile?.education
          : dto.education,
      certifications:
        dto.certifications === undefined
          ? profile.freelancerProfile?.certifications
          : dto.certifications,
      languages:
        dto.languages === undefined
          ? profile.freelancerProfile?.languages
          : dto.languages,
      experience:
        dto.experience === undefined
          ? profile.freelancerProfile?.experience
          : dto.experience,
    };

    if (
      this.profileRevisionService.requiresManualReview(
        profile.profileCompletionPercent,
      )
    ) {
      return this.profileRevisionService.submitFreelancer(
        currentUserId,
        profile.id,
        update,
        profile.profileCompletionPercent,
      );
    }

    const updated = await this.profileRepository.updateFreelancerProfile(
      profile.id,
      update,
    );
    this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${currentUserId}`);
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: profile.id,
    });
    return this.profileRevisionService.directUpdateResult(
      updated?.profileCompletionPercent ?? profile.profileCompletionPercent,
    );
  }

  async getSkills(profileId: number) {
    const profile =
      await this.profileRepository.findFreelancerProfileById(profileId);
    if (!profile || !this.isPublicFreelancerProfile(profile)) {
      throw FreelancerProfileNotFoundException();
    }

    return this.profileRepository.findSkillsByProfileId(profile.id);
  }

  async searchSkillSuggestions(search?: string) {
    return this.profileRepository.searchActiveCatalogSkills(search?.trim());
  }

  async addSkill(
    profileId: number,
    currentUserId: number,
    dto: AddFreelancerSkillType,
  ) {
    const profile =
      await this.profileRepository.findFreelancerProfileById(profileId);
    if (!profile || profile.user?.role?.name !== RoleName.FREELANCER) {
      throw FreelancerProfileNotFoundException();
    }

    if (profile.userId !== currentUserId) {
      throw ProfileForbiddenException();
    }

    // Chuẩn hoá về skill trong catalog: kỹ năng gõ tự do chưa tồn tại sẽ được tạo mới
    const catalogSkill = await this.profileRepository.findOrCreateCatalogSkill(
      dto.skillName,
    );

    const existingSkill =
      await this.profileRepository.findSkillByProfileIdAndSkillId(
        profile.id,
        catalogSkill.id,
      );
    if (existingSkill) {
      throw FreelancerSkillDuplicateException();
    }

    const result = await this.profileRepository
      .addSkillToProfile(profile.id, catalogSkill.id, dto.proficiencyLevel)
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw FreelancerSkillDuplicateException();
        }
        throw error;
      });
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: profile.id,
    });
    return result;
  }

  async deleteSkill(skillId: number, currentUserId: number) {
    const skill = await this.profileRepository.findSkillById(skillId);
    if (!skill) {
      throw FreelancerSkillNotFoundException();
    }

    if (skill.freelancerProfile.profile.userId !== currentUserId) {
      throw SkillForbiddenException();
    }

    const result = await this.profileRepository.deleteSkill(skillId);
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: skill.freelancerProfile.profile.id,
    });
    return result;
  }
}
