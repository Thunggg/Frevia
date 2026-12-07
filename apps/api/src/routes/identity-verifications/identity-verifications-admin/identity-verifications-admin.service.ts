import { Injectable, Optional } from '@nestjs/common';
import { existsSync } from 'fs';
import { NotificationType, VerificationStatus } from '@prisma/client';
import { AppNotificationService } from '../../../shared/services/app-notification.service';
import { EmailService } from '../../../shared/services/email.service';
import { isAbsolute, relative, resolve } from 'path';
import {
  IdentityVerificationAlreadyReviewedException,
  IdentityVerificationFileInvalidException,
  IdentityVerificationNotFoundException,
} from './identity-verifications-admin.error';
import { IdentityVerificationsAdminRepository } from './identity-verifications-admin.repo';

type ReviewableStatus =
  | typeof VerificationStatus.APPROVED
  | typeof VerificationStatus.REJECTED;

@Injectable()
export class IdentityVerificationsAdminService {
  constructor(
    private readonly repository: IdentityVerificationsAdminRepository,
    @Optional() private readonly appNotification?: AppNotificationService,
    @Optional() private readonly emailService?: EmailService,
  ) {}

  private presentFileUrl<
    T extends {
      id: number;
      fileUrl: string;
      backFileUrl?: string | null;
      aiSelfieSummary?: unknown;
    },
  >(document: T) {
    const selfieSummary =
      document.aiSelfieSummary &&
      typeof document.aiSelfieSummary === 'object' &&
      !Array.isArray(document.aiSelfieSummary)
        ? (document.aiSelfieSummary as Record<string, unknown>)
        : null;
    const rawSelfieUrl =
      typeof selfieSummary?.fileUrl === 'string'
        ? selfieSummary.fileUrl
        : null;
    const presentedSelfieSummary =
      selfieSummary && rawSelfieUrl?.startsWith('local://')
        ? {
            ...selfieSummary,
            fileUrl: `/api/backend/admin/identity-verifications/${document.id}/file?side=selfie`,
          }
        : document.aiSelfieSummary;

    return {
      ...document,
      fileUrl: document.fileUrl.startsWith('local://')
        ? `/api/backend/admin/identity-verifications/${document.id}/file`
        : document.fileUrl,
      backFileUrl:
        typeof document.backFileUrl === 'string' &&
        document.backFileUrl.startsWith('local://')
          ? `/api/backend/admin/identity-verifications/${document.id}/file?side=back`
          : (document.backFileUrl ?? null),
      aiSelfieSummary: presentedSelfieSummary,
    };
  }

  private presentList<T extends { id: number; fileUrl: string }>(
    documents: T[],
  ) {
    return documents.map((document) => this.presentFileUrl(document));
  }

  async list(params: {
    page: number;
    limit: number;
    status?: string;
    search?: string;
  }) {
    const status = params.status as VerificationStatus | undefined;
    const result = await this.repository.findDocuments({
      page: params.page,
      limit: params.limit,
      status,
      search: params.search || undefined,
    });

    return {
      documents: this.presentList(result.documents),
      pagination: {
        page: params.page,
        limit: params.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / params.limit),
      },
    };
  }

  async detail(id: number) {
    const document = await this.repository.findDocumentById(id);
    if (!document) throw IdentityVerificationNotFoundException();
    return this.presentFileUrl(document);
  }

  async review(
    id: number,
    adminId: number,
    status: ReviewableStatus,
    reviewNotes: string | null,
  ) {
    const document = await this.repository.findDocumentRaw(id);
    if (!document) throw IdentityVerificationNotFoundException();
    if (document.status !== VerificationStatus.PENDING) {
      throw IdentityVerificationAlreadyReviewedException();
    }

    const reviewed = await this.repository.reviewDocument(
      id,
      adminId,
      status,
      reviewNotes,
    );
    if (!reviewed) throw IdentityVerificationNotFoundException();
    const isApproved = status === VerificationStatus.APPROVED;
    await this.appNotification?.send({
      userId: document.userId,
      type: NotificationType.SYSTEM_ANNOUNCEMENT,
      title: isApproved
        ? 'Identity verification approved'
        : 'Identity verification rejected',
      message: isApproved
        ? 'Your identity verification (CCCD) has been approved.'
        : reviewNotes
          ? `Your identity verification (CCCD) was rejected. Reason: ${reviewNotes}`
          : 'Your identity verification (CCCD) was rejected.',
      data: {
        kind: isApproved ? 'IDENTITY_APPROVED' : 'IDENTITY_REJECTED',
        documentId: reviewed.id,
        ...(reviewNotes ? { reviewNotes } : {}),
        href: '/freelancer/profile?tab=identity',
      },
    });
    if (reviewed.user?.email) {
      void this.emailService?.sendIdentityVerificationResult({
        email: reviewed.user.email,
        displayName: reviewed.user.profile?.displayName ?? null,
        approved: isApproved,
        reviewNotes,
      });
    }
    return this.presentFileUrl(reviewed);
  }

  async getLocalFile(
    id: number,
    side: 'front' | 'back' | 'selfie' = 'front',
  ) {
    const document = await this.repository.findDocumentRaw(id);
    if (!document) throw IdentityVerificationNotFoundException();
    const selfieSummary =
      document.aiSelfieSummary &&
      typeof document.aiSelfieSummary === 'object' &&
      !Array.isArray(document.aiSelfieSummary)
        ? (document.aiSelfieSummary as Record<string, unknown>)
        : null;
    const source =
      side === 'back'
        ? document.backFileUrl
        : side === 'selfie'
          ? (typeof selfieSummary?.fileUrl === 'string'
              ? selfieSummary.fileUrl
              : null)
          : document.fileUrl;
    if (!source?.startsWith('local://')) {
      throw IdentityVerificationFileInvalidException();
    }

    const relativePath = source.slice('local://'.length);
    const uploadsRoot = resolve(process.cwd(), 'uploads');
    const absolutePath = resolve(uploadsRoot, relativePath);
    const pathFromUploadsRoot = relative(uploadsRoot, absolutePath);
    if (
      pathFromUploadsRoot.startsWith('..') ||
      isAbsolute(pathFromUploadsRoot)
    ) {
      throw IdentityVerificationFileInvalidException();
    }
    if (!existsSync(absolutePath)) {
      throw IdentityVerificationNotFoundException();
    }

    return {
      absolutePath,
      fileName: relativePath.split('/').at(-1) ?? 'document',
    };
  }
}
