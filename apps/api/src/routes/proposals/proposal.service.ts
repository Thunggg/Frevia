import { HttpException, Injectable, Optional } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import {
  CreateProposalBodyType,
  ClientJobProposalsResponseType,
  ClientJobProposalsPageType,
  ClientJobProposalsQueryType,
  ClientProposalDetailType,
  MyProposalsQueryType,
  MyProposalsResponseType,
  ProposalDetailType,
  ProposalType,
  ProposalStatusType,
  RoleName,
  SaveProposalDraftBodyType,
  UpdateProposalBodyType,
  MAX_PROPOSALS_PER_JOB_PER_FREELANCER,
  MIN_PROPOSAL_BID_AMOUNT,
  MAX_PROPOSAL_BID_AMOUNT,
  MIN_PROPOSAL_DELIVERY_DAYS,
  MAX_PROPOSAL_DELIVERY_DAYS,
} from '@shared/types';

import {
  ActiveProposalExistsException,
  BidAmountTooLowException,
  BidAmountTooLargeException,
  CannotProposeOwnJobException,
  ExtremeBidAmountException,
  FreelancerBannedException,
  MaxProposalSubmissionsExceededException,
  ProposalClientOnlyException,
  FailedToCreateProposalException,
  FailedToLoadProposalException,
  FailedToUpdateProposalException,
  ProposalForbiddenException,
  ProposalFreelancerOnlyException,
  ProposalIdentityNotVerifiedException,
  ProposalJobExpiredException,
  ProposalJobNotFoundException,
  ProposalJobPositionsFilledException,
  ProposalJobUnavailableException,
  ProposalIncompleteException,
  ProposalNotDraftException,
  ProposalNotFoundException,
  ProposalNotSubmittedException,
  ProposalDeliveryDaysTooLargeException,
  ProposalDeliveryExceedsDeadlineException,
} from './proposal.error';
import { ProposalRepository } from './proposal.repo';
import { AppNotificationService } from '../../shared/services/app-notification.service';

// Khách hàng còn có thể từ chối / tuyển trên các trạng thái này.
const ACTIONABLE_STATUSES: ProposalStatusType[] = ['SUBMITTED'];

@Injectable()
export class ProposalService {
  constructor(
    private readonly proposalRepository: ProposalRepository,
    @Optional() private readonly notificationService?: AppNotificationService,
  ) {}

  async createProposal(
    userId: number,
    roleName: string,
    jobId: number,
    body: CreateProposalBodyType,
  ): Promise<ProposalType> {
    await this.assertCanPropose(userId, roleName, jobId);
    const job = await this.proposalRepository.findJobForProposal(jobId);
    this.assertBidSafeguard(
      body.bidAmount,
      job?.budgetMin ? Number(job.budgetMin) : null,
      job?.budgetMax ? Number(job.budgetMax) : null,
    );
    this.assertDeliveryDaysSafeguard(body.deliveryDays, job?.deadline);
    try {
      const created = await this.proposalRepository.createSubmitted(
        jobId,
        userId,
        body,
      );
      if (job) {
        const freelancer =
          await this.proposalRepository.findFreelancerStatus(userId);
        const freelancerName =
          freelancer?.profile?.displayName?.trim() ||
          freelancer?.email ||
          'A freelancer';
        const jobTitle = job.title ?? `Job #${job.id}`;
        await this.notificationService?.send({
          userId: job.clientId,
          type: NotificationType.PROPOSAL_NEW,
          title: 'New proposal received',
          message: `${freelancerName} submitted a proposal for "${jobTitle}".`,
          data: {
            href: `/client/jobs/${job.id}`,
            jobId: job.id,
            proposalId: created.id,
            jobTitle,
            freelancerId: userId,
            freelancerName,
          },
        });
      }
      return created;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToCreateProposalException();
      }
      throw error;
    }
  }

  async saveDraft(
    userId: number,
    roleName: string,
    jobId: number,
    body: SaveProposalDraftBodyType,
  ): Promise<ProposalType> {
    await this.assertCanPropose(userId, roleName, jobId);
    const job = await this.proposalRepository.findJobForProposal(jobId);
    if (body.bidAmount !== undefined && body.bidAmount !== null) {
      this.assertBidSafeguard(
        body.bidAmount,
        job?.budgetMin ? Number(job.budgetMin) : null,
        job?.budgetMax ? Number(job.budgetMax) : null,
      );
    }
    if (body.deliveryDays !== undefined && body.deliveryDays !== null) {
      this.assertDeliveryDaysSafeguard(body.deliveryDays, job?.deadline);
    }
    try {
      return await this.proposalRepository.createDraft(jobId, userId, body);
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToCreateProposalException();
      }
      throw error;
    }
  }

  async updateDraft(
    userId: number,
    roleName: string,
    proposalId: number,
    body: SaveProposalDraftBodyType,
  ): Promise<ProposalType> {
    this.assertFreelancer(roleName);
    const proposal = await this.getOwnedDraft(userId, proposalId);
    await this.assertCanPropose(userId, roleName, proposal.jobId, proposal.id);
    const job = await this.proposalRepository.findJobForProposal(
      proposal.jobId,
    );
    if (body.bidAmount !== undefined && body.bidAmount !== null) {
      this.assertBidSafeguard(
        body.bidAmount,
        job?.budgetMin ? Number(job.budgetMin) : null,
        job?.budgetMax ? Number(job.budgetMax) : null,
      );
    }
    if (body.deliveryDays !== undefined && body.deliveryDays !== null) {
      this.assertDeliveryDaysSafeguard(body.deliveryDays, job?.deadline);
    }
    try {
      return await this.proposalRepository.updateDraft(proposal.id, body);
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateProposalException();
      }
      throw error;
    }
  }

  /**
   * UC-32.04 — Cập nhật đề xuất (DRAFT hoặc SUBMITTED).
   */
  async updateProposal(
    userId: number,
    roleName: string,
    proposalId: number,
    body: UpdateProposalBodyType,
  ): Promise<ProposalType> {
    this.assertFreelancer(roleName);
    const proposal = await this.proposalRepository.findProposal(proposalId);
    if (!proposal || proposal.deletedAt) throw ProposalNotFoundException();
    if (proposal.freelancerId !== userId) throw ProposalForbiddenException();

    if (proposal.status !== 'DRAFT' && proposal.status !== 'SUBMITTED') {
      throw ProposalNotSubmittedException();
    }

    await this.assertCanPropose(userId, roleName, proposal.jobId, proposal.id);

    const job = await this.proposalRepository.findJobForProposal(
      proposal.jobId,
    );
    if (body.bidAmount !== undefined && body.bidAmount !== null) {
      this.assertBidSafeguard(
        body.bidAmount,
        job?.budgetMin ? Number(job.budgetMin) : null,
        job?.budgetMax ? Number(job.budgetMax) : null,
      );
    }
    if (body.deliveryDays !== undefined && body.deliveryDays !== null) {
      this.assertDeliveryDaysSafeguard(body.deliveryDays, job?.deadline);
    }

    try {
      return await this.proposalRepository.updateDraft(proposal.id, body);
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateProposalException();
      }
      throw error;
    }
  }

  async submitDraft(
    userId: number,
    roleName: string,
    proposalId: number,
  ): Promise<ProposalType> {
    this.assertFreelancer(roleName);
    const proposal = await this.getOwnedDraft(userId, proposalId);

    // Re-check eligibility at submission time; a job may have changed since draft was saved.
    await this.assertCanPropose(userId, roleName, proposal.jobId, proposal.id);

    if (
      !proposal.coverLetter ||
      !proposal.coverLetter.trim() ||
      !proposal.bidAmount ||
      Number(proposal.bidAmount) <= 0 ||
      !proposal.deliveryDays ||
      proposal.deliveryDays <= 0
    ) {
      throw ProposalIncompleteException();
    }

    const job = await this.proposalRepository.findJobForProposal(
      proposal.jobId,
    );
    this.assertBidSafeguard(
      proposal.bidAmount ? Number(proposal.bidAmount) : null,
      job?.budgetMin ? Number(job.budgetMin) : null,
      job?.budgetMax ? Number(job.budgetMax) : null,
    );
    this.assertDeliveryDaysSafeguard(proposal.deliveryDays, job?.deadline);

    try {
      const submitted = await this.proposalRepository.submitDraft(proposal.id);
      if (job) {
        const freelancer =
          await this.proposalRepository.findFreelancerStatus(userId);
        const freelancerName =
          freelancer?.profile?.displayName?.trim() ||
          freelancer?.email ||
          'A freelancer';
        const jobTitle = job.title ?? `Job #${job.id}`;
        await this.notificationService?.send({
          userId: job.clientId,
          type: NotificationType.PROPOSAL_NEW,
          title: 'New proposal received',
          message: `${freelancerName} submitted a proposal for "${jobTitle}".`,
          data: {
            href: `/client/jobs/${job.id}`,
            jobId: job.id,
            proposalId: submitted.id,
            jobTitle,
            freelancerId: userId,
            freelancerName,
          },
        });
      }
      return submitted;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateProposalException();
      }
      throw error;
    }
  }

  async getMyProposals(
    userId: number,
    roleName: string,
    query: MyProposalsQueryType,
  ): Promise<MyProposalsResponseType> {
    this.assertFreelancer(roleName);
    try {
      await this.expireStaleProposals();
      return await this.proposalRepository.getMyProposals(userId, query);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadProposalException();
    }
  }

  async getMyActiveProposalForJob(
    userId: number,
    roleName: string,
    jobId: number,
  ): Promise<ProposalType | null> {
    this.assertFreelancer(roleName);
    try {
      return await this.proposalRepository.findMyActiveProposal(jobId, userId);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadProposalException();
    }
  }

  async getSubmittedProposalsForClientJob(
    userId: number,
    roleName: string,
    jobId: number,
  ): Promise<ClientJobProposalsResponseType> {
    if (roleName !== RoleName.CLIENT) throw ProposalClientOnlyException();

    const job = await this.proposalRepository.findJobForClientProposals(jobId);
    if (!job) throw ProposalJobNotFoundException();
    if (job.deletedAt) throw ProposalJobUnavailableException();
    if (job.clientId !== userId) throw ProposalForbiddenException();

    if (job.status === 'CANCELLED') {
      await this.proposalRepository.cancelPendingProposalsForJob(job.id);
    }

    try {
      await this.expireStaleProposals();
      return await this.proposalRepository.findSubmittedProposalsForClientJob(
        job.id,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadProposalException();
    }
  }

  async getSubmittedProposalsPageForClientJob(
    userId: number,
    roleName: string,
    jobId: number,
    query: ClientJobProposalsQueryType,
  ): Promise<ClientJobProposalsPageType> {
    if (roleName !== RoleName.CLIENT) throw ProposalClientOnlyException();

    const job = await this.proposalRepository.findJobForClientProposals(jobId);
    if (!job) throw ProposalJobNotFoundException();
    if (job.deletedAt) throw ProposalJobUnavailableException();
    if (job.clientId !== userId) throw ProposalForbiddenException();

    if (job.status === 'CANCELLED') {
      await this.proposalRepository.cancelPendingProposalsForJob(job.id);
    }

    try {
      await this.expireStaleProposals();
      return await this.proposalRepository.findSubmittedProposalsPageForClientJob(
        job.id,
        query,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadProposalException();
    }
  }

  async getProposalDetailForClient(
    userId: number,
    roleName: string,
    proposalId: number,
  ): Promise<ClientProposalDetailType> {
    if (roleName !== RoleName.CLIENT) throw ProposalClientOnlyException();

    try {
      await this.expireStaleProposals();
      const access =
        await this.proposalRepository.findProposalForClientDecision(proposalId);
      if (!access || access.deletedAt) throw ProposalNotFoundException();
      if (!access.job || access.job.deletedAt) {
        throw ProposalJobUnavailableException();
      }
      if (access.job.clientId !== userId) throw ProposalForbiddenException();

      const proposal =
        await this.proposalRepository.findProposalDetailForClient(proposalId);
      if (!proposal) throw ProposalNotFoundException();
      return proposal;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadProposalException();
    }
  }

  async withdrawProposal(
    userId: number,
    roleName: string,
    proposalId: number,
  ): Promise<ProposalType> {
    this.assertFreelancer(roleName);
    await this.expireStaleProposals();
    const proposal = await this.proposalRepository.findProposal(proposalId);
    if (!proposal || proposal.deletedAt) throw ProposalNotFoundException();
    if (proposal.freelancerId !== userId) throw ProposalForbiddenException();
    this.assertActionable(proposal.status);

    try {
      const withdrawn = await this.proposalRepository.withdrawProposal(
        proposal.id,
      );
      const [job, freelancer] = await Promise.all([
        this.proposalRepository.findJobForProposal(proposal.jobId),
        this.proposalRepository.findFreelancerStatus(userId),
      ]);
      if (job) {
        const freelancerName =
          freelancer?.profile?.displayName?.trim() ||
          freelancer?.email ||
          'A freelancer';
        const jobTitle = job.title ?? `Job #${job.id}`;
        await this.notificationService?.send({
          userId: job.clientId,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Proposal withdrawn',
          message: `${freelancerName} withdrew their proposal for "${jobTitle}".`,
          data: {
            href: `/client/jobs/${job.id}`,
            kind: 'PROPOSAL_WITHDRAWN',
            jobId: job.id,
            proposalId: withdrawn.id,
            jobTitle,
            freelancerId: userId,
            freelancerName,
          },
        });
      }
      return withdrawn;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateProposalException();
      }
      throw error;
    }
  }

  async rejectProposal(
    userId: number,
    roleName: string,
    proposalId: number,
  ): Promise<ProposalType> {
    if (roleName !== RoleName.CLIENT) throw ProposalClientOnlyException();

    await this.expireStaleProposals();
    const proposal =
      await this.proposalRepository.findProposalForClientDecision(proposalId);
    if (!proposal || proposal.deletedAt) throw ProposalNotFoundException();
    if (!proposal.job || proposal.job.deletedAt) {
      throw ProposalJobUnavailableException();
    }
    if (proposal.job.clientId !== userId) throw ProposalForbiddenException();
    this.assertActionable(proposal.status);

    try {
      const rejected = await this.proposalRepository.rejectProposal(
        proposal.id,
      );
      const jobTitle = proposal.job.title ?? `Job #${proposal.job.id}`;
      await this.notificationService?.send({
        userId: proposal.freelancerId,
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Proposal not selected',
        message: `Your proposal for "${jobTitle}" was declined by the client.`,
        data: {
          href: `/freelancer/proposals/${proposal.id}`,
          kind: 'PROPOSAL_REJECTED',
          jobId: proposal.job.id,
          proposalId: proposal.id,
          jobTitle,
        },
      });
      return rejected;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateProposalException();
      }
      throw error;
    }
  }

  /**
   * UC-32.06 — Tuyển (hire) một đề xuất.
   *
   * Job SINGLE: nhận 1 người thì các đề xuất còn lại bị REJECTED.
   * Job MULTIPLE: các đề xuất khác giữ nguyên trạng thái; job chỉ đóng khi đủ số vị trí.
   */
  async acceptProposal(
    userId: number,
    roleName: string,
    proposalId: number,
  ): Promise<ProposalType> {
    if (roleName !== RoleName.CLIENT) throw ProposalClientOnlyException();
    const isVerified = await this.proposalRepository.isIdentityVerified(userId);
    if (!isVerified) {
      throw ProposalIdentityNotVerifiedException();
    }

    await this.expireStaleProposals();
    const proposal =
      await this.proposalRepository.findProposalForClientDecision(proposalId);
    if (!proposal || proposal.deletedAt) throw ProposalNotFoundException();
    if (!proposal.job || proposal.job.deletedAt) {
      throw ProposalJobUnavailableException();
    }
    if (proposal.job.clientId !== userId) throw ProposalForbiddenException();
    this.assertActionable(proposal.status);
    if (proposal.job.status !== 'OPEN') throw ProposalJobUnavailableException();
    if (proposal.bidAmount === null) throw ProposalIncompleteException();
    if (proposal.job.positionsFilled >= proposal.job.positionsRequired) {
      throw ProposalJobPositionsFilledException();
    }

    try {
      return await this.proposalRepository.hireProposal({
        proposalId: proposal.id,
        jobId: proposal.job.id,
        clientId: proposal.job.clientId,
        freelancerId: proposal.freelancerId,
        bidAmount: Number(proposal.bidAmount),
        jobTitle: proposal.job.title,
        hiringType: proposal.job.hiringType,
        positionsRequired: proposal.job.positionsRequired,
      });
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        throw FailedToUpdateProposalException();
      }
      throw error;
    }
  }

  async getProposalDetail(
    userId: number,
    roleName: string,
    proposalId: number,
  ): Promise<ProposalDetailType> {
    this.assertFreelancer(roleName);
    try {
      await this.expireStaleProposals();
      const proposal =
        await this.proposalRepository.getProposalDetail(proposalId);
      if (!proposal) throw ProposalNotFoundException();
      if (proposal.freelancerId !== userId) throw ProposalForbiddenException();
      return proposal;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw FailedToLoadProposalException();
    }
  }

  private assertFreelancer(roleName: string): void {
    if (roleName !== RoleName.FREELANCER)
      throw ProposalFreelancerOnlyException();
  }

  // Chỉ đề xuất đang chờ khách hàng xử lý mới được phỏng vấn/từ chối/tuyển/rút.
  private assertActionable(status: ProposalStatusType): void {
    if (!ACTIONABLE_STATUSES.includes(status)) {
      throw ProposalNotSubmittedException();
    }
  }

  // Đề xuất quá hạn xử lý (khách hàng không hoạt động) được chuyển sang EXPIRED
  // trước khi đọc/quyết định để trạng thái hiển thị luôn đúng.
  private async expireStaleProposals(): Promise<void> {
    await this.proposalRepository.expireOverdueProposals();
  }

  private async assertCanPropose(
    userId: number,
    roleName: string,
    jobId: number,
    ignoredProposalId?: number,
  ): Promise<void> {
    // 1 is guaranteed by the global AuthGuard before the controller is reached.
    this.assertFreelancer(roleName); // 2

    // BR-PR11: Kiểm tra trạng thái tài khoản Freelancer (không bị ban / xóa)
    const freelancer =
      await this.proposalRepository.findFreelancerStatus(userId);
    if (!freelancer || freelancer.isBanned || freelancer.deletedAt) {
      throw FreelancerBannedException();
    }

    const isVerified = await this.proposalRepository.isIdentityVerified(userId);
    if (!isVerified) {
      throw ProposalIdentityNotVerifiedException();
    }

    const job = await this.proposalRepository.findJobForProposal(jobId); // 3
    if (!job) throw ProposalJobNotFoundException();
    if (job.deletedAt) throw ProposalJobUnavailableException(); // 4
    if (job.client.isBanned || job.client.deletedAt) {
      throw ProposalJobUnavailableException(); // 5
    }
    if (job.status !== 'OPEN') throw ProposalJobUnavailableException(); // 6
    if (job.expiryDate && job.expiryDate <= new Date()) {
      throw ProposalJobExpiredException(); // 7
    }
    if (job.deadline && job.deadline <= new Date()) {
      throw ProposalJobExpiredException();
    }
    if (job.clientId === userId) throw CannotProposeOwnJobException(); // 8

    // 9 — job đã tuyển đủ số vị trí (SINGLE: 1, MULTIPLE: positionsRequired).
    if (job.positionsFilled >= job.positionsRequired) {
      throw ProposalJobPositionsFilledException();
    }

    const activeProposal = await this.proposalRepository.findActiveProposal(
      job.id,
      userId,
      ignoredProposalId,
    );
    if (activeProposal) throw ActiveProposalExistsException(); // 10

    // BR-PR13: Giới hạn tối đa 3 lần nộp cho cùng 1 công việc
    if (!ignoredProposalId) {
      const submissionCount =
        await this.proposalRepository.countProposalsByFreelancerAndJob(
          job.id,
          userId,
        );
      if (submissionCount >= MAX_PROPOSALS_PER_JOB_PER_FREELANCER) {
        throw MaxProposalSubmissionsExceededException();
      }
    }
  }

  // BR-PR15: Ràng buộc an toàn giá chào thầu
  private assertBidSafeguard(
    bidAmount?: number | null,
    budgetMin?: number | null,
    budgetMax?: number | null,
  ): void {
    if (bidAmount === undefined || bidAmount === null) return;
    const bid = Number(bidAmount);
    if (bid < MIN_PROPOSAL_BID_AMOUNT) {
      throw BidAmountTooLowException();
    }
    if (bid > MAX_PROPOSAL_BID_AMOUNT) {
      throw BidAmountTooLargeException();
    }
    if (
      budgetMin !== null &&
      budgetMin !== undefined &&
      Number(budgetMin) > 0
    ) {
      if (bid < Number(budgetMin) / 10) {
        throw ExtremeBidAmountException();
      }
    }
    if (
      budgetMax !== null &&
      budgetMax !== undefined &&
      Number(budgetMax) > 0
    ) {
      if (bid > Number(budgetMax) * 10) {
        throw ExtremeBidAmountException();
      }
    }
  }

  private assertDeliveryDaysSafeguard(
    deliveryDays?: number | null,
    deadline?: Date | string | null,
  ): void {
    if (deliveryDays === undefined || deliveryDays === null) return;
    const days = Number(deliveryDays);
    if (
      days < MIN_PROPOSAL_DELIVERY_DAYS ||
      days > MAX_PROPOSAL_DELIVERY_DAYS
    ) {
      throw ProposalDeliveryDaysTooLargeException();
    }
    if (deadline) {
      const deadlineDate = new Date(deadline);
      const now = new Date();
      const expectedFinishDate = new Date(
        now.getTime() + days * 24 * 60 * 60 * 1000,
      );
      if (expectedFinishDate.getTime() > deadlineDate.getTime()) {
        throw ProposalDeliveryExceedsDeadlineException();
      }
    }
  }

  private async getOwnedDraft(userId: number, proposalId: number) {
    const proposal = await this.proposalRepository.findProposal(proposalId);
    if (!proposal || proposal.deletedAt) throw ProposalNotFoundException();
    if (proposal.freelancerId !== userId) throw ProposalForbiddenException();
    if (proposal.status !== 'DRAFT') throw ProposalNotDraftException();
    return proposal;
  }
}
