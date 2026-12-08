import { HttpException, Injectable, Logger } from '@nestjs/common';
import { ContractStatus } from '@prisma/client';
import { getEffectiveContractDeadlineMs, RoleName } from '@shared/types';
import { CloudinaryService } from '../../shared/services/cloudinary.service';
import {
  ContractNotFoundException,
  ContractPdfCannotBeDeletedException,
  FailedToDeleteSharedFileException,
  FailedToLoadSharedFilesException,
  FailedToUploadSharedFileException,
  SharedFileDeleteExpiredException,
  SharedFileForbiddenException,
  SharedFileNotFoundException,
} from './shared-file.error';
import { SharedFileRepository } from './shared-file.repo';

@Injectable()
export class SharedFileService {
  private readonly logger = new Logger(SharedFileService.name);

  constructor(
    private readonly sharedFileRepository: SharedFileRepository,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async getSharedFiles(userId: number, roleName: string, contractId: number) {
    try {
      const contract =
        await this.sharedFileRepository.findContractById(contractId);
      if (!contract) {
        throw ContractNotFoundException();
      }

      const isStaff =
        roleName === RoleName.ADMIN ||
        (roleName !== RoleName.CLIENT && roleName !== RoleName.FREELANCER);
      const isParticipant =
        contract.clientId === userId ||
        contract.freelancerId === userId ||
        isStaff;

      if (!isParticipant) {
        throw SharedFileForbiddenException();
      }

      return await this.sharedFileRepository.findByContractId(contractId);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw FailedToLoadSharedFilesException();
    }
  }

  async uploadSharedFile(
    userId: number,
    roleName: string,
    contractId: number,
    file: Express.Multer.File,
  ) {
    try {
      const contract =
        await this.sharedFileRepository.findContractById(contractId);
      if (!contract) {
        throw ContractNotFoundException();
      }

      const isStaff =
        roleName === RoleName.ADMIN ||
        (roleName !== RoleName.CLIENT && roleName !== RoleName.FREELANCER);
      const isParticipant =
        contract.clientId === userId ||
        contract.freelancerId === userId ||
        isStaff;

      if (!isParticipant) {
        throw SharedFileForbiddenException();
      }

      const ALLOWED_UPLOAD_STATUSES: ContractStatus[] = [
        ContractStatus.ACTIVE,
        ContractStatus.PENDING_SIGN,
        ContractStatus.AWAITING_PAYMENT,
      ];

      if (
        !ALLOWED_UPLOAD_STATUSES.includes(contract.status as ContractStatus)
      ) {
        throw SharedFileForbiddenException();
      }

      if (
        contract.expiresAt &&
        getEffectiveContractDeadlineMs(contract.expiresAt) < Date.now()
      ) {
        throw SharedFileForbiddenException();
      }

      const cloudinaryResult = await this.cloudinaryService.uploadFile(
        file,
        `frevia/contracts/${contractId}`,
      );

      try {
        return await this.sharedFileRepository.create({
          contractId,
          uploaderId: userId,
          fileUrl: cloudinaryResult.secure_url,
          publicId: cloudinaryResult.public_id,
          fileName: file.originalname,
        });
      } catch (dbError) {
        if (cloudinaryResult.public_id) {
          await this.cloudinaryService
            .deleteFile(cloudinaryResult.public_id)
            .catch((cleanupErr) => {
              this.logger.warn(
                `Failed to rollback shared file ${cloudinaryResult.public_id} on Cloudinary: ${cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr)}`,
              );
            });
        }
        throw dbError;
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw FailedToUploadSharedFileException();
    }
  }

  async deleteSharedFile(
    userId: number,
    roleName: string,
    contractId: number,
    fileId: number,
  ) {
    try {
      const contract =
        await this.sharedFileRepository.findContractById(contractId);
      if (!contract) {
        throw ContractNotFoundException();
      }

      const file = await this.sharedFileRepository.findById(fileId);
      if (!file || file.contractId !== contractId || file.deletedAt) {
        throw SharedFileNotFoundException();
      }

      const fileNameLower = file.fileName?.toLowerCase() ?? '';
      const contractSlug =
        'slug' in contract && typeof contract.slug === 'string'
          ? contract.slug.toLowerCase()
          : '';
      const expectedContractPdfName = contractSlug
        ? `contract-${contract.id}-${contractSlug}.pdf`
        : null;
      const isContractPdf =
        file.publicId === `contract-${contract.id}-pdf` ||
        (expectedContractPdfName !== null
          ? fileNameLower === expectedContractPdfName
          : fileNameLower.startsWith(`contract-${contract.id}-`) &&
            fileNameLower.endsWith('.pdf'));

      if (isContractPdf) {
        throw ContractPdfCannotBeDeletedException();
      }

      const isUploader = file.uploaderId === userId;
      const isAdmin =
        roleName === RoleName.ADMIN ||
        (roleName !== RoleName.CLIENT && roleName !== RoleName.FREELANCER);

      if (!isUploader && !isAdmin) {
        throw SharedFileForbiddenException();
      }

      const ALLOWED_DELETE_STATUSES: ContractStatus[] = [
        ContractStatus.ACTIVE,
        ContractStatus.PENDING_SIGN,
        ContractStatus.AWAITING_PAYMENT,
      ];

      if (
        !isAdmin &&
        (!ALLOWED_DELETE_STATUSES.includes(contract.status as ContractStatus) ||
          (contract.expiresAt &&
            getEffectiveContractDeadlineMs(contract.expiresAt) < Date.now()))
      ) {
        throw SharedFileForbiddenException();
      }

      const ONE_HOUR_MS = 60 * 60 * 1000;
      const isExpired = Date.now() - file.createdAt.getTime() > ONE_HOUR_MS;

      if (isExpired && !isAdmin) {
        throw SharedFileDeleteExpiredException();
      }

      const deletedFile = await this.sharedFileRepository.softDelete(fileId);

      if (file.publicId) {
        try {
          await this.cloudinaryService.deleteFile(file.publicId);
        } catch (cleanupErr) {
          this.logger.warn(
            `Failed to delete shared file ${file.publicId} on Cloudinary after DB soft-delete: ${cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr)}`,
          );
        }
      }

      return deletedFile;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw FailedToDeleteSharedFileException();
    }
  }
}
