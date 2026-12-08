import { InternalServerErrorException } from '@nestjs/common';
import { ContractStatus, MilestoneStatus } from '@prisma/client';
import { CloudinaryService } from '../../shared/services/cloudinary.service';
import { MilestoneFileRepository } from './milestone-file.repo';
import { MilestoneFileService } from './milestone-file.service';

describe('MilestoneFileService', () => {
  let service: MilestoneFileService;
  let uploadFileMock: jest.Mock;
  let deleteFileMock: jest.Mock;
  let createMilestoneFileMock: jest.Mock;
  let findFileByIdMock: jest.Mock;
  let softDeleteFileMock: jest.Mock;

  const activeContract = {
    id: 10,
    clientId: 1,
    freelancerId: 2,
    status: ContractStatus.ACTIVE,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };

  const activeMilestone = {
    id: 20,
    contractId: 10,
    status: MilestoneStatus.IN_PROGRESS,
  };

  beforeEach(() => {
    uploadFileMock = jest.fn();
    deleteFileMock = jest.fn().mockResolvedValue({ result: 'ok' });
    createMilestoneFileMock = jest.fn();
    findFileByIdMock = jest.fn();
    softDeleteFileMock = jest.fn();

    const repo = {
      findContractById: jest.fn().mockResolvedValue(activeContract),
      findMilestoneById: jest.fn().mockResolvedValue(activeMilestone),
      findFilesByMilestoneId: jest.fn(),
      createMilestoneFile: createMilestoneFileMock,
      findFileById: findFileByIdMock,
      softDeleteFile: softDeleteFileMock,
    } as unknown as MilestoneFileRepository;

    const cloudinaryService = {
      uploadFile: uploadFileMock,
      deleteFile: deleteFileMock,
    } as unknown as CloudinaryService;

    service = new MilestoneFileService(repo, cloudinaryService);
  });

  it('soft-deletes DB record before deleting from Cloudinary and tolerates cleanup failure', async () => {
    findFileByIdMock.mockResolvedValue({
      id: 77,
      milestoneId: 20,
      uploaderId: 2,
      publicId: 'frevia/milestones/20/asset',
      deletedAt: null,
      submissions: [],
    });

    const callOrder: string[] = [];
    const deletedRow = { id: 77, deletedAt: new Date() };
    softDeleteFileMock.mockImplementation(() => {
      callOrder.push('softDeleteFile');
      return Promise.resolve(deletedRow);
    });
    deleteFileMock.mockImplementation(() => {
      callOrder.push('cloudinaryDelete');
      return Promise.reject(new Error('Cloudinary timeout'));
    });

    await expect(service.deleteMilestoneFile(2, 10, 20, 77)).resolves.toEqual(
      deletedRow,
    );
    expect(callOrder).toEqual(['softDeleteFile', 'cloudinaryDelete']);
  });

  it('surfaces upload failure even if Cloudinary rollback fails', async () => {
    const file = {
      originalname: 'deliverable.zip',
      buffer: Buffer.from('zip'),
    } as Express.Multer.File;
    uploadFileMock.mockResolvedValue({
      secure_url: 'https://cdn.example.com/deliverable.zip',
      public_id: 'frevia/milestones/20/deliverable',
    });
    createMilestoneFileMock.mockRejectedValue(new Error('DB down'));
    deleteFileMock.mockRejectedValue(new Error('Cleanup failed'));

    await expect(service.uploadMilestoneFile(2, 10, 20, file)).rejects.toThrow(
      InternalServerErrorException,
    );

    expect(deleteFileMock).toHaveBeenCalledWith(
      'frevia/milestones/20/deliverable',
    );
  });
});
