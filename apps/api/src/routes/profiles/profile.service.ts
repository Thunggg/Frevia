import { Injectable, Logger, Optional } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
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
import { AppNotificationService } from '../../shared/services/app-notification.service';
import { CacheService } from '../../shared/services/cache.service';
import { CloudinaryService } from '../../shared/services/cloudinary.service';
import { AUTH_ME_CACHE_PREFIX } from '../auth/auth.service';
import { SkillResolverService } from '../../shared/services/skill-resolver.service';
import { ProfileRevisionService } from '../profile-revisions/profile-revision.service';
import { EmbeddingOutboxService } from '../recommendations/embedding-outbox.service';
import {
  CatalogSkillNotFoundException,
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
  CvNotValidException,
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
  private readonly persistedCvParseJobIds = new Set<string>();
  private readonly persistingCvParseJobs = new Map<
    string,
    Promise<Awaited<ReturnType<ProfileRepository['createCvAnalysis']>> | null>
  >();

  constructor(
    private readonly profileRepository: ProfileRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly aiCvAnalyzer: AiCvAnalyzerService,
    private readonly skillResolver: SkillResolverService,
    private readonly profileRevisionService: ProfileRevisionService,
    private readonly embeddingOutbox: EmbeddingOutboxService,
    @Optional() private readonly cacheService?: CacheService,
    @Optional() private readonly appNotification?: AppNotificationService,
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
      const uploaded = await this.cloudinary.uploadAuthenticatedFile(
        file,
        `frevia/cvs/${userId}`,
      );
      cvPublicId = uploaded.public_id ?? null;
      // Store an opaque authenticated reference (never a permanent public or pre-signed CDN URL).
      cvUrl = cvPublicId
        ? `cloudinary-auth://${cvPublicId}`
        : uploaded.secure_url;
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
    // Invalidate & best-effort cancel any previous in-flight CV parse job when the CV is uploaded or replaced
    const previousJob = this.activeCvParseJobs.get(profileId);
    this.activeCvParseJobs.delete(profileId);
    if (previousJob) {
      void this.aiCvAnalyzer.cancelParseJob?.(previousJob.jobId);
    }
    const { freelancerProfile } = profile;
    const targetFpId = cv.id ?? freelancerProfile?.id;
    if (targetFpId) {
      await this.profileRepository.discardPendingCvAnalyses?.(targetFpId);
    }
    if (freelancerProfile?.cvPublicId) {
      await this.cloudinary
        .deleteFile(freelancerProfile.cvPublicId)
        .catch(() => undefined);
    } else if (freelancerProfile?.cvUrl?.startsWith('local://')) {
      const oldPath = this.resolveLocalCvPath(freelancerProfile.cvUrl);
      if (oldPath) await unlink(oldPath).catch(() => undefined);
    }
    const freelancerDocId = cv.id ?? profile.freelancerProfile?.id ?? profile.id;
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: freelancerDocId,
    });
    this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${userId}`);
    const isProtectedUrl =
      cv.cvUrl?.startsWith('local://') ||
      cv.cvUrl?.startsWith('cloudinary-auth://');
    return {
      cvUrl: isProtectedUrl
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
    const previousJob = this.activeCvParseJobs.get(profileId);
    this.activeCvParseJobs.delete(profileId);
    if (previousJob) {
      void this.aiCvAnalyzer.cancelParseJob?.(previousJob.jobId);
    }
    if (cv.id) {
      await this.profileRepository.discardPendingCvAnalyses?.(cv.id);
    }
    // Deleting the PDF CV file does not delete the FreelancerProfile; re-index remaining profile data
    await this.embeddingOutbox.enqueueAndProcess({
      eventType: 'UPSERT',
      documentType: 'CV',
      documentId: cv.id ?? profile.id,
    });
    return { message: 'CV deleted successfully.' };
  }

  async getCvFile(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    const cvUrl = cv?.cvUrl;
    if (!cvUrl) throw CvNotFoundException();
    if (cvUrl.startsWith('cloudinary-auth://')) {
      const publicId =
        cv.cvPublicId || cvUrl.slice('cloudinary-auth://'.length);
      const signed = this.cloudinary.getSignedAuthenticatedUrl(publicId, {
        ttlSeconds: 300,
      });
      return {
        remoteUrl: signed.url,
        expiresAt: signed.expiresAt,
        expiresInSeconds: signed.expiresInSeconds,
        fileName: cv.cvFileName ?? 'cv.pdf',
      };
    }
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
      cv.cvPublicId,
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
      if (errMsg.includes('CV_NOT_VALID')) {
        throw CvNotValidException();
      }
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
      // Verify the tracked job is actually still PENDING/PROCESSING on the AI service
      // before deduplicating (prevents returning a dead/finished jobId).
      try {
        const live = await this.aiCvAnalyzer.getParseJobStatus(existing.jobId);
        if (live.status === 'PENDING' || live.status === 'PROCESSING') {
          return {
            jobId: existing.jobId,
            status: live.status,
            deduplicated: true,
            resumed: true,
          };
        }
      } catch {
        // Fall through to clear stale in-memory entry and enqueue a fresh job
      }
      this.activeCvParseJobs.delete(profileId);
    }

    const { buffer, fileName } = await this.readCvBytes(
      cvUrl,
      cv.cvFileName ?? 'cv.pdf',
      cv.cvPublicId,
    );

    let created: { jobId: string; status: string; deduplicated: boolean };
    try {
      created = await this.aiCvAnalyzer.enqueueParseJob(buffer, fileName, {
        profileId,
        userId,
        cvUrl,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to enqueue CV parse job for profile ${profileId}: ${errMsg}`,
      );
      if (errMsg.includes('CV_NOT_VALID')) throw CvNotValidException();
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
    void this.watchCvParseAndPersistDraft(
      profileId,
      userId,
      cv,
      cvUrl,
      created.jobId,
    );

    return {
      jobId: created.jobId,
      status: created.status,
      deduplicated: created.deduplicated,
      resumed: created.deduplicated,
    };
  }

  private async canonicalizeDraftSkills(
    skills: CvAnalysisPayloadType['skills'],
  ): Promise<CvAnalysisPayloadType['skills']> {
    if (
      skills.length === 0 ||
      typeof this.skillResolver?.resolveSkillEntries !== 'function'
    ) {
      return skills;
    }

    const entries = await this.skillResolver.resolveSkillEntries(
      skills.map((skill) => skill.name),
    );
    const resolvedByInput = new Map<string, string | null>();
    for (const entry of entries) {
      resolvedByInput.set(
        entry.name.trim().toLowerCase(),
        entry.skill?.name ?? null,
      );
    }

    const deduped = new Map<string, CvAnalysisPayloadType['skills'][number]>();
    for (const skill of skills) {
      const inputKey = skill.name.trim().toLowerCase();
      const catalogName = resolvedByInput.get(inputKey) ?? null;
      const finalName = catalogName ?? skill.name;
      const inCatalog = catalogName !== null;
      const key = finalName.trim().toLowerCase();
      const prev = deduped.get(key);
      if (!prev) {
        deduped.set(key, {
          ...skill,
          name: finalName,
          inCatalog,
        });
      } else {
        deduped.set(key, {
          ...prev,
          proficiencyLevel:
            skill.proficiencyLevel !== null &&
            (prev.proficiencyLevel === null ||
              skill.proficiencyLevel > prev.proficiencyLevel)
              ? skill.proficiencyLevel
              : prev.proficiencyLevel,
          confidence:
            skill.confidence !== null &&
            (prev.confidence === null || skill.confidence > prev.confidence)
              ? skill.confidence
              : prev.confidence,
          evidence: prev.evidence ?? skill.evidence,
          inCatalog: Boolean(prev.inCatalog || inCatalog),
        });
      }
    }

    return [...deduped.values()];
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
    const canonicalSkills = await this.canonicalizeDraftSkills(analysis.skills);
    const payload: CvAnalysisPayloadType = {
      skills: canonicalSkills,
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

  async getActiveCvParseJob(profileId: number, userId: number) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    const cvUrl = cv?.cvUrl;
    if (!cvUrl || !cv) {
      return { jobId: null };
    }

    const tracked = this.activeCvParseJobs.get(profileId);
    if (tracked && tracked.cvUrl === cvUrl) {
      try {
        const live = await this.aiCvAnalyzer.getParseJobStatus(tracked.jobId);
        if (live.status === 'PENDING' || live.status === 'PROCESSING') {
          return {
            jobId: tracked.jobId,
            status: live.status,
            step: live.step,
            progress: live.progress,
          };
        }
      } catch {
        // Fall through to query AI service directly
      }
      this.activeCvParseJobs.delete(profileId);
    }

    const active = await this.aiCvAnalyzer.getActiveParseJob?.(
      profileId,
      cvUrl,
    );
    if (!active) {
      return { jobId: null };
    }

    // Re-attach background watcher if NestJS restarted while FastAPI kept processing
    this.activeCvParseJobs.set(profileId, {
      jobId: active.jobId,
      cvUrl,
      startedAt: Date.now(),
    });
    void this.watchCvParseAndPersistDraft(
      profileId,
      userId,
      cv,
      cvUrl,
      active.jobId,
    );

    return active;
  }

  private async persistCvParseJobOnce(
    jobId: string,
    cv: {
      id: number;
      cvFileName: string | null;
      cvUploadedAt: Date | null;
    },
    cvUrl: string,
    analysis: AiCvAnalysis,
  ) {
    const existingPromise = this.persistingCvParseJobs.get(jobId);
    if (existingPromise) {
      return existingPromise;
    }
    if (this.persistedCvParseJobIds.has(jobId)) {
      return null;
    }

    const work = (async () => {
      const saved = await this.persistCvAnalysisDraft(cv, cvUrl, analysis);
      this.persistedCvParseJobIds.add(jobId);
      return saved;
    })();

    this.persistingCvParseJobs.set(jobId, work);
    try {
      return await work;
    } finally {
      if (this.persistingCvParseJobs.get(jobId) === work) {
        this.persistingCvParseJobs.delete(jobId);
      }
    }
  }

  private async watchCvParseAndPersistDraft(
    profileId: number,
    userId: number,
    cv: {
      id: number;
      cvFileName: string | null;
      cvUploadedAt: Date | null;
    },
    cvUrl: string,
    jobId: string,
  ): Promise<void> {
    const deadline = Date.now() + 300_000;
    const fileName = cv.cvFileName ?? 'cv.pdf';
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
          if (
            current?.jobId === jobId &&
            statusRes.analysis &&
            !this.persistedCvParseJobIds.has(jobId)
          ) {
            try {
              const saved = await this.persistCvParseJobOnce(
                jobId,
                cv,
                cvUrl,
                statusRes.analysis,
              );
              if (saved) {
                this.logger.log(
                  `Saved background CV analysis draft for profile ${profileId} (job=${jobId})`,
                );
                await this.appNotification?.send({
                  userId,
                  type: NotificationType.SYSTEM_ANNOUNCEMENT,
                  title: 'AI CV analysis completed',
                  message: `AI finished analyzing "${fileName}". Review the draft and apply updates to your profile.`,
                  data: {
                    kind: 'CV_ANALYSIS_READY',
                    fileName,
                    profileId,
                    href: '/freelancer/profile?tab=professional&reviewCv=1',
                  },
                });
              }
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
        if (statusRes?.status === 'FAILED') {
          const current = this.activeCvParseJobs.get(profileId);
          if (current?.jobId === jobId) {
            await this.appNotification?.send({
              userId,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: 'AI CV analysis failed',
              message: `Unable to analyze "${fileName}". Please check your file and try again.`,
              data: {
                kind: 'CV_ANALYSIS_FAILED',
                fileName,
                profileId,
                href: '/freelancer/profile?tab=professional',
              },
            });
          }
          return;
        }
        if (statusRes?.status === 'CANCELLED') {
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

  async getCvAnalysis(profileId: number, userId: number, jobId?: string) {
    const profile = await this.getOwnedFreelancerProfile(profileId, userId);
    const cv = profile.freelancerProfile;
    if (!cv) throw CvAnalysisNotFoundException();

    // If the background watcher is currently persisting this exact jobId to DB,
    // wait for that write to finish before querying findPendingCvAnalysis so we
    // never race and return an earlier CV's stale draft.
    if (jobId && this.persistingCvParseJobs.has(jobId)) {
      await this.persistingCvParseJobs.get(jobId)?.catch(() => undefined);
    }

    let row = await this.profileRepository.findPendingCvAnalysis(cv.id);

    // Recovery path: if NestJS restarted, the in-memory watcher hasn't saved yet,
    // or a previous PENDING draft exists from before this re-analysis job, hydrate
    // directly from the completed FastAPI job record.
    if (jobId && cv.cvUrl && !this.persistedCvParseJobIds.has(jobId)) {
      try {
        const statusRes = await this.aiCvAnalyzer.getParseJobStatus(jobId);
        const expectedDocId = this.aiCvAnalyzer.buildCvParseDocumentId?.(
          profileId,
          cv.cvUrl,
        );
        const matchesCurrentCv =
          !statusRes.documentId ||
          !expectedDocId ||
          statusRes.documentId === expectedDocId;

        if (
          statusRes.status === 'READY' &&
          statusRes.analysis &&
          matchesCurrentCv
        ) {
          const jobFinishedMs = statusRes.finishedAt
            ? statusRes.finishedAt * 1000
            : null;
          const rowIsStale = Boolean(row?.cvUrl && row.cvUrl !== cv.cvUrl);
          const rowIsOlder =
            !row ||
            rowIsStale ||
            (jobFinishedMs !== null &&
              row.updatedAt.getTime() < jobFinishedMs - 1_000);
          if (rowIsOlder) {
            const recovered = await this.persistCvParseJobOnce(
              jobId,
              cv,
              cv.cvUrl,
              statusRes.analysis,
            );
            row =
              recovered ??
              (await this.profileRepository.findPendingCvAnalysis(cv.id));
            this.logger.log(
              `Recovered completed CV analysis draft for profile ${profileId} from job=${jobId}`,
            );
          }
        }
      } catch {
        // Fall through to existing row or 404 if job does not exist / AI unavailable
      }
    }

    if (!row) throw CvAnalysisNotFoundException();
    const draft = this.toCvAnalysisDraft(row, cv.cvUrl);
    if (
      draft.payload.skills.length > 0 &&
      draft.payload.skills.some((skill) => skill.inCatalog === undefined)
    ) {
      draft.payload = {
        ...draft.payload,
        skills: await this.canonicalizeDraftSkills(draft.payload.skills),
      };
    }
    return draft;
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

    const requestedSkills = dto.skills ?? [];
    const resolvedEntries =
      requestedSkills.length > 0
        ? await this.skillResolver.resolveSkillEntries(
            requestedSkills.map((skill) => skill.skillName),
          )
        : [];
    const catalogByInput = new Map<string, { id: number; name: string }>();
    for (const entry of resolvedEntries) {
      if (entry.skill) {
        catalogByInput.set(entry.name.trim().toLowerCase(), entry.skill);
      }
    }

    const unknownSkillNames: string[] = [];
    const resolvedSkills: {
      skillId: number;
      skillName: string;
      proficiencyLevel: number;
    }[] = [];
    const seenSkillIds = new Set<number>();
    for (const skill of requestedSkills) {
      const normalizedKey = skill.skillName.trim().toLowerCase();
      const catalog = catalogByInput.get(normalizedKey);
      if (!catalog) {
        unknownSkillNames.push(skill.skillName.trim());
        continue;
      }
      if (existingSkillIds.has(catalog.id) || seenSkillIds.has(catalog.id)) {
        continue;
      }
      seenSkillIds.add(catalog.id);
      resolvedSkills.push({
        skillId: catalog.id,
        skillName: catalog.name,
        proficiencyLevel: skill.proficiencyLevel,
      });
    }
    if (unknownSkillNames.length > 0) {
      throw CatalogSkillNotFoundException(unknownSkillNames);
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
    let summary: string | null | undefined;
    let overwriteBio: boolean | undefined;
    if (dto.summary !== undefined) {
      const trimmedSummary = dto.summary?.trim() || null;
      summary = trimmedSummary;
      if (trimmedSummary) {
        overwriteBio = true;
      }
    } else if (typeof rawPayload?.summary === 'string') {
      summary = rawPayload.summary;
    }

    // Mọi thao tác áp dụng CV đều đi qua hàng đợi Admin duyệt (`ProfileRevision`).
    // Chỉ khi Admin approve thì dữ liệu mới ghi vào hồ sơ thật và kích hoạt EmbeddingOutboxEvent.
    const result = await this.profileRevisionService.submitCvImport({
      userId,
      profileId: profile.id,
      freelancerProfileId: analysis.freelancerProfile.id,
      analysisId,
      skills: resolvedSkills,
      experience,
      education,
      projects,
      ...(summary !== undefined ? { summary } : {}),
      ...(overwriteBio ? { overwriteBio: true } : {}),
    });
    if (!result) throw CvAnalysisNotPendingException();

    this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${userId}`);

    return {
      message: ProfileMessage.PROFILE_REVISION_SUBMITTED,
      status: 'CONFIRMED' as const,
      reviewRequired: true,
      revisionId: result.revision.id,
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
    cvPublicId?: string | null,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    if (cvUrl.startsWith('local://')) {
      const absolutePath = this.resolveLocalCvPath(cvUrl);
      if (!absolutePath) throw CvNotFoundException();
      const buffer = await readFile(absolutePath);
      return { buffer, fileName };
    }

    const fetchUrl = cvUrl.startsWith('cloudinary-auth://')
      ? this.cloudinary.getSignedAuthenticatedUrl(
          cvPublicId || cvUrl.slice('cloudinary-auth://'.length),
          { ttlSeconds: 120 },
        ).url
      : cvUrl;

    let response: Response;
    try {
      response = await fetch(fetchUrl);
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
      documentId: profile.freelancerProfile?.id ?? profile.id,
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
    const trimmed = search?.trim();
    return this.profileRepository.searchActiveCatalogSkills(trimmed);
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

    // Chế độ Chặt: chỉ cho phép gắn kỹ năng đã tồn tại trong bảng Skill dùng chung
    const catalogSkill = await this.skillResolver.resolveSkill(dto.skillName);
    if (!catalogSkill) {
      throw CatalogSkillNotFoundException([dto.skillName.trim()]);
    }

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
      documentId: profile.freelancerProfile?.id ?? profile.id,
    });
    this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${currentUserId}`);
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
      documentId: skill.freelancerProfile.id ?? skill.freelancerProfile.profile.id,
    });
    this.cacheService?.del(`${AUTH_ME_CACHE_PREFIX}${currentUserId}`);
    return result;
  }
}
