import { HttpException, Injectable, Logger } from '@nestjs/common';
import { ContractStatus, MilestoneStatus } from '@prisma/client';
import { getEffectiveContractDeadlineMs, RoleName } from '@shared/types';
import { CloudinaryService } from '../../shared/services/cloudinary.service';
import { MilestoneFileRepository } from './milestone-file.repo';
import {
  FailedToDeleteMilestoneFileException,
  FailedToLoadMilestoneFilesException,
  FailedToUploadMilestoneFileException,
  MilestoneFileContractNotFoundException,
  MilestoneFileForbiddenException,
  MilestoneFileMilestoneNotFoundException,
  MilestoneFileNotFoundException,
  MilestoneFileRequiredException,
  MilestoneFileSubmittedCannotDeleteException,
} from './milestone-file.error';

@Injectable()
export class MilestoneFileService {
  private readonly logger = new Logger(MilestoneFileService.name);

  constructor(
    private readonly milestoneFileRepository: MilestoneFileRepository,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async getMilestoneFiles(
    userId: number,
    roleName: string,
    contractId: number,
    milestoneId: number,
  ) {
    try {
      const contract =
        await this.milestoneFileRepository.findContractById(contractId);
      if (!contract) throw MilestoneFileContractNotFoundException();

      const isStaff =
        roleName === RoleName.ADMIN ||
        (roleName !== RoleName.CLIENT && roleName !== RoleName.FREELANCER);
      const isParticipant =
        contract.clientId === userId ||
        contract.freelancerId === userId ||
        isStaff;

      if (!isParticipant) throw MilestoneFileForbiddenException();

      const milestone =
        await this.milestoneFileRepository.findMilestoneById(milestoneId);
      if (!milestone) throw MilestoneFileMilestoneNotFoundException();

      if (milestone.contractId !== contractId)
        throw MilestoneFileForbiddenException();

      return await this.milestoneFileRepository.getMilestoneFiles(milestoneId);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadMilestoneFilesException();
    }
  }

  async uploadMilestoneFile(
    userId: number,
    contractId: number,
    milestoneId: number,
    file: Express.Multer.File,
  ) {
    try {
      if (!file) {
        throw MilestoneFileRequiredException();
      }
      const contract =
        await this.milestoneFileRepository.findContractById(contractId);
      if (!contract) throw MilestoneFileContractNotFoundException();

      const isParticipant =
        contract.clientId === userId || contract.freelancerId === userId;

      if (!isParticipant) throw MilestoneFileForbiddenException();

      const milestone =
        await this.milestoneFileRepository.findMilestoneById(milestoneId);
      if (!milestone) throw MilestoneFileMilestoneNotFoundException();

      if (milestone.contractId !== contractId)
        throw MilestoneFileForbiddenException();

      const ALLOWED_CONTRACT_STATUSES: ContractStatus[] = [
        ContractStatus.ACTIVE,
        ContractStatus.PENDING_SIGN,
        ContractStatus.AWAITING_PAYMENT,
      ];

      if (
        !ALLOWED_CONTRACT_STATUSES.includes(
          contract.status as ContractStatus,
        ) ||
        milestone.status === MilestoneStatus.COMPLETED ||
        milestone.status === MilestoneStatus.DISPUTED ||
        (contract.expiresAt &&
          getEffectiveContractDeadlineMs(contract.expiresAt) < Date.now())
      ) {
        throw MilestoneFileForbiddenException();
      }

      const cloudinaryResult = await this.cloudinaryService.uploadFile(
        file,
        `frevia/milestones/${milestoneId}`,
      );
      try {
        return await this.milestoneFileRepository.createMilestoneFile({
          milestoneId,
          uploaderId: userId,
          fileUrl: cloudinaryResult.secure_url,
          publicId: cloudinaryResult.public_id,
          fileName: file.originalname,
        });
      } catch (error) {
        if (cloudinaryResult.public_id) {
          await this.cloudinaryService
            .deleteFile(cloudinaryResult.public_id)
            .catch((cleanupErr) => {
              this.logger.warn(
                `Failed to rollback milestone file ${cloudinaryResult.public_id} on Cloudinary: ${cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr)}`,
              );
            });
        }

        throw error;
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToUploadMilestoneFileException();
    }
  }

  async deleteMilestoneFile(
    userId: number,
    contractId: number,
    milestoneId: number,
    fileId: number,
  ) {
    try {
      const contract =
        await this.milestoneFileRepository.findContractById(contractId);
      if (!contract) throw MilestoneFileContractNotFoundException();

      const isParticipant =
        contract.clientId === userId || contract.freelancerId === userId;

      if (!isParticipant) {
        throw MilestoneFileForbiddenException();
      }

      const milestone =
        await this.milestoneFileRepository.findMilestoneById(milestoneId);
      if (!milestone) throw MilestoneFileMilestoneNotFoundException();

      if (milestone.contractId !== contractId)
        throw MilestoneFileForbiddenException();

      const ALLOWED_CONTRACT_STATUSES: ContractStatus[] = [
        ContractStatus.ACTIVE,
        ContractStatus.PENDING_SIGN,
        ContractStatus.AWAITING_PAYMENT,
      ];

      if (
        !ALLOWED_CONTRACT_STATUSES.includes(
          contract.status as ContractStatus,
        ) ||
        milestone.status === MilestoneStatus.COMPLETED ||
        milestone.status === MilestoneStatus.DISPUTED ||
        (contract.expiresAt &&
          getEffectiveContractDeadlineMs(contract.expiresAt) < Date.now())
      ) {
        throw MilestoneFileForbiddenException();
      }

      const file = await this.milestoneFileRepository.findFileById(fileId);
      if (!file || file.milestoneId !== milestoneId || file.deletedAt) {
        throw MilestoneFileNotFoundException();
      }

      if (file.submissions && file.submissions.length > 0) {
        throw MilestoneFileSubmittedCannotDeleteException();
      }

      if (file.uploaderId !== userId) {
        throw MilestoneFileForbiddenException();
      }

      const deletedFile =
        await this.milestoneFileRepository.softDeleteFile(fileId);

      if (file.publicId) {
        try {
          await this.cloudinaryService.deleteFile(file.publicId);
        } catch (cleanupErr) {
          this.logger.warn(
            `Failed to delete milestone file ${file.publicId} on Cloudinary after DB soft-delete: ${cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr)}`,
          );
        }
      }

      return deletedFile;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToDeleteMilestoneFileException();
    }
  }
}
