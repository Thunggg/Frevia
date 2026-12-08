import {
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ContractStatus } from '@prisma/client';
import { RoleName } from '@shared/types';
import { CloudinaryService } from '../../shared/services/cloudinary.service';
import { SharedFileRepository } from './shared-file.repo';
import { SharedFileService } from './shared-file.service';

describe('SharedFileService', () => {
  let service: SharedFileService;
  let uploadFileMock: jest.Mock;
  let deleteFileMock: jest.Mock;
  let createMock: jest.Mock;
  let findByIdMock: jest.Mock;
  let softDeleteMock: jest.Mock;

  const activeContract = {
    id: 10,
    slug: 'con-react-platform-10',
    clientId: 1,
    freelancerId: 2,
    status: ContractStatus.ACTIVE,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    signedByClient: true,
    signedByFreelancer: true,
  };

  beforeEach(() => {
    uploadFileMock = jest.fn();
    deleteFileMock = jest.fn().mockResolvedValue({ result: 'ok' });
    createMock = jest.fn();
    findByIdMock = jest.fn();
    softDeleteMock = jest.fn();

    const repo = {
      create: createMock,
      findById: findByIdMock,
      findByContractId: jest.fn(),
      softDelete: softDeleteMock,
      findContractById: jest.fn().mockResolvedValue(activeContract),
    } as unknown as SharedFileRepository;

    const cloudinaryService = {
      uploadFile: uploadFileMock,
      deleteFile: deleteFileMock,
    } as unknown as CloudinaryService;

    service = new SharedFileService(repo, cloudinaryService);
  });

  it('rolls back Cloudinary upload when DB record creation fails', async () => {
    const file = {
      originalname: 'spec.pdf',
      buffer: Buffer.from('pdf'),
    } as Express.Multer.File;
    uploadFileMock.mockResolvedValue({
      secure_url: 'https://cdn.example.com/spec.pdf',
      public_id: 'frevia/contracts/10/spec',
    });
    createMock.mockRejectedValue(new Error('DB write error'));

    await expect(service.uploadSharedFile(1, 10, file)).rejects.toThrow(
      InternalServerErrorException,
    );

    expect(deleteFileMock).toHaveBeenCalledWith('frevia/contracts/10/spec');
  });

  it('allows uploader to delete user file named contract-draft.pdf', async () => {
    findByIdMock.mockResolvedValue({
      id: 55,
      contractId: 10,
      uploaderId: 1,
      fileName: 'contract-draft.pdf',
      publicId: 'frevia/contracts/10/contract-draft',
      fileUrl: 'https://cdn.example.com/contract-draft.pdf',
      createdAt: new Date(),
      deletedAt: null,
    });

    const callOrder: string[] = [];
    softDeleteMock.mockImplementation(() => {
      callOrder.push('softDelete');
      return Promise.resolve({ id: 55, deletedAt: new Date() });
    });
    deleteFileMock.mockImplementation(() => {
      callOrder.push('cloudinaryDelete');
      return Promise.resolve({ result: 'ok' });
    });

    await service.deleteSharedFile(1, RoleName.CLIENT, 10, 55);

    expect(callOrder).toEqual(['softDelete', 'cloudinaryDelete']);
  });

  it('blocks deletion of generated system contract PDF by filename or publicId', async () => {
    findByIdMock.mockResolvedValueOnce({
      id: 56,
      contractId: 10,
      uploaderId: 1,
      fileName: 'Contract-10-con-react-platform-10.pdf',
      publicId: 'frevia/contracts/10/Contract-10-con-react-platform-10',
      fileUrl: 'https://cdn.example.com/Contract-10-con-react-platform-10.pdf',
      createdAt: new Date(),
      deletedAt: null,
    });

    await expect(
      service.deleteSharedFile(1, RoleName.ADMIN, 10, 56),
    ).rejects.toThrow(ForbiddenException);

    findByIdMock.mockResolvedValueOnce({
      id: 57,
      contractId: 10,
      uploaderId: 1,
      fileName: 'legacy-name.pdf',
      publicId: 'contract-10-pdf',
      fileUrl: 'local://contracts/10/legacy-name.pdf',
      createdAt: new Date(),
      deletedAt: null,
    });

    await expect(
      service.deleteSharedFile(1, RoleName.CLIENT, 10, 57),
    ).rejects.toThrow(ForbiddenException);
  });

  it('still succeeds when Cloudinary cleanup fails after DB soft-delete', async () => {
    findByIdMock.mockResolvedValue({
      id: 58,
      contractId: 10,
      uploaderId: 1,
      fileName: 'brief.pdf',
      publicId: 'frevia/contracts/10/brief',
      fileUrl: 'https://cdn.example.com/brief.pdf',
      createdAt: new Date(),
      deletedAt: null,
    });
    const softDeletedRecord = { id: 58, deletedAt: new Date() };
    softDeleteMock.mockResolvedValue(softDeletedRecord);
    deleteFileMock.mockRejectedValue(new Error('Cloudinary 503'));

    await expect(
      service.deleteSharedFile(1, RoleName.CLIENT, 10, 58),
    ).resolves.toEqual(softDeletedRecord);
  });
});
