import { UnprocessableEntityException } from '@nestjs/common';
import {
  ContractStatus,
  MilestonePaymentStatus,
  MilestoneStatus,
  SubmissionStatus,
} from '@prisma/client';
import { RoleName } from '@shared/types';
import { PaymentService } from '../payments/payment.service';
import { MilestoneSubmissionRepository } from './milestone-submission.repo';
import { MilestoneSubmissionService } from './milestone-submission.service';

describe('MilestoneSubmissionService', () => {
  const buildService = (contractStatus: ContractStatus) => {
    const createSubmission = jest.fn();
    const requestChanges = jest.fn();
    const approveSubmission = jest.fn();
    const releaseMilestone = jest.fn();

    const repo = {
      findContractById: jest.fn().mockResolvedValue({
        id: 10,
        slug: 'ctr-10',
        clientId: 1,
        freelancerId: 2,
        status: contractStatus,
        expiresAt: new Date(Date.now() + 86400000),
      }),
      findMilestoneById: jest.fn().mockResolvedValue({
        id: 20,
        contractId: 10,
        title: 'Milestone 1',
        status: MilestoneStatus.IN_PROGRESS,
        paymentStatus: MilestonePaymentStatus.FUNDED,
      }),
      findSubmissionById: jest.fn().mockResolvedValue({
        id: 30,
        milestoneId: 20,
        status: SubmissionStatus.PENDING_REVIEW,
      }),
      createSubmission,
      requestChanges,
      approveSubmission,
    } as unknown as MilestoneSubmissionRepository;

    const paymentService = {
      releaseMilestone,
    } as unknown as PaymentService;

    return {
      service: new MilestoneSubmissionService(repo, paymentService),
      createSubmission,
      requestChanges,
      approveSubmission,
      releaseMilestone,
    };
  };

  it('rejects submitMilestone when contract status is not ACTIVE', async () => {
    const { service, createSubmission } = buildService(
      ContractStatus.CANCELLED,
    );

    await expect(
      service.submitMilestone(2, RoleName.FREELANCER, 10, 20, {
        message: 'Done',
        links: [],
        fileIds: [],
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(createSubmission).not.toHaveBeenCalled();
  });

  it('rejects requestChanges when contract status is DISPUTED or CANCELLED', async () => {
    const { service, requestChanges } = buildService(ContractStatus.DISPUTED);

    await expect(
      service.requestChanges(1, RoleName.CLIENT, 10, 20, 30, {
        changeRequestMessage: 'Fix layout',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(requestChanges).not.toHaveBeenCalled();
  });

  it('rejects approveMilestone when contract status is not ACTIVE', async () => {
    const { service, approveSubmission, releaseMilestone } = buildService(
      ContractStatus.DISPUTED,
    );

    await expect(
      service.approveMilestone(1, RoleName.CLIENT, 10, 20, 30),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(releaseMilestone).not.toHaveBeenCalled();
    expect(approveSubmission).not.toHaveBeenCalled();
  });
});
