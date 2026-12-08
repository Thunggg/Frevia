import { Injectable } from '@nestjs/common';
import {
  ContractStatus,
  HiringType,
  JobStatus,
  MilestonePaymentStatus,
  MilestoneStatus,
  NotificationType,
  PlatformFeeStatus,
  Prisma,
  ProposalStatus,
} from '@prisma/client';
import {
  CreateContractBodyType,
  GetContractListQueryType,
  UpdateContractBodyType,
} from '@shared/types';
import { PrismaService } from '../../shared/services/prisma.service';
import {
  ProposalJobPositionsFilledException,
  ProposalNotActionableException,
} from './contract.error';
import { createContractSlug } from '../../shared/helper/contract.slug';

const contractDetailSelect = {
  id: true,
  slug: true,
  jobId: true,
  proposalId: true,
  clientId: true,
  freelancerId: true,
  terms: true,
  totalAmount: true,
  status: true,
  clientPlatformFee: true,
  platformFee: true,
  platformFeeStatus: true,
  platformFeePaidAt: true,
  clientFeeStatus: true,
  clientFeePaidAt: true,
  freelancerFeeStatus: true,
  freelancerFeePaidAt: true,
  signedByClient: true,
  signedByFreelancer: true,
  clientSignedAt: true,
  freelancerSignedAt: true,
  rejectedAt: true,
  rejectReason: true,
  holdPaymentIntentId: true,
  holdMilestoneIds: true,
  createdAt: true,
  signedAt: true,
  completedAt: true,
  expiresAt: true,
  deletedAt: true,
  client: {
    select: {
      id: true,
      email: true,
      profile: {
        select: { displayName: true, avatarUrl: true },
      },
    },
  },
  freelancer: {
    select: {
      id: true,
      email: true,
      profile: {
        select: { displayName: true, avatarUrl: true },
      },
    },
  },
  job: {
    select: { id: true, title: true, slug: true },
  },
  milestones: {
    where: { deletedAt: null },
    select: {
      id: true,
      contractId: true,
      title: true,
      description: true,
      amount: true,
      status: true,
      paymentStatus: true,
      dueDate: true,
      completedAt: true,
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.ContractSelect;

@Injectable()
export class ContractRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findProposalWithJob(proposalId: number) {
    return this.prisma.proposal.findUnique({
      where: { id: proposalId },
      select: {
        id: true,
        status: true,
        freelancerId: true,
        job: {
          select: {
            id: true,
            clientId: true,
            title: true,
            hiringType: true,
            positionsFilled: true,
            positionsRequired: true,
          },
        },
      },
    });
  }

  async findContractByProposalId(proposalId: number) {
    return this.prisma.contract.findUnique({
      where: { proposalId },
      select: { id: true },
    });
  }

  async findContractById(contractId: number) {
    return this.prisma.contract.findUnique({
      where: { id: contractId },
      select: {
        id: true,
        slug: true,
        jobId: true,
        proposalId: true,
        clientId: true,
        freelancerId: true,
        status: true,
        totalAmount: true,
        platformFee: true,
        clientPlatformFee: true,
        platformFeeStatus: true,
        platformFeePaidAt: true,
        clientFeeStatus: true,
        clientFeePaidAt: true,
        freelancerFeeStatus: true,
        freelancerFeePaidAt: true,
        signedByClient: true,
        signedByFreelancer: true,
        clientSignedAt: true,
        freelancerSignedAt: true,
        expiresAt: true,
        rejectedAt: true,
        rejectReason: true,
        holdPaymentIntentId: true,
        holdMilestoneIds: true,
      },
    });
  }

  async findContractMilestoneDueDates(contractId: number) {
    return this.prisma.milestone.findMany({
      where: { contractId, deletedAt: null },
      select: { id: true, title: true, dueDate: true },
    });
  }

  async findContractMilestonesWithStatus(contractId: number) {
    return this.prisma.milestone.findMany({
      where: { contractId, deletedAt: null },
      select: {
        id: true,
        title: true,
        status: true,
        paymentStatus: true,
      },
    });
  }

  async findContractBySlug(slug: string) {
    const cleanSlug = slug.replace(/^#/, '').trim();
    const strippedId = cleanSlug.replace(/^(CON|CTR|contract)-/i, '');
    const parsedId = Number(strippedId) || Number(cleanSlug);

    const contract = await this.prisma.contract.findFirst({
      where: {
        OR: [
          { slug },
          { slug: cleanSlug },
          ...(Number.isInteger(parsedId) && parsedId > 0
            ? [{ id: parsedId }]
            : []),
        ],
        deletedAt: null,
      },
      select: contractDetailSelect,
    });

    if (!contract) return null;

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      clientPlatformFee:
        contract.clientPlatformFee != null
          ? Number(contract.clientPlatformFee)
          : 0,
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
      milestones: contract.milestones?.map((m) => ({
        ...m,
        amount: Number(m.amount),
      })),
    };
  }

  async createContract(
    data: CreateContractBodyType,
    clientId: number,
    freelancerId: number,
    jobId: number,
  ) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { title: true },
    });
    const slug = createContractSlug(job?.title);
    const total = Number(data.totalAmount);
    const clientPlatformFee = Math.round(total * 0.03 * 100) / 100;
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // 1. Tạo hợp đồng
      const contract = await tx.contract.create({
        data: {
          slug,
          jobId,
          proposalId: data.proposalId,
          clientId,
          freelancerId,
          totalAmount: data.totalAmount,
          clientPlatformFee,
          platformFee: clientPlatformFee,
          terms: data.terms ?? null,
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
          status: ContractStatus.AWAITING_PAYMENT,
        },
      });

      // 2. Tạo milestones
      const milestonesData =
        data.milestones && data.milestones.length > 0
          ? data.milestones.map((m) => ({
              contractId: contract.id,
              title: m.title,
              description: m.description ?? null,
              amount: m.amount,
              dueDate: m.dueDate ? new Date(m.dueDate) : null,
              status: MilestoneStatus.PENDING,
            }))
          : [
              {
                contractId: contract.id,
                title: `${job?.title ?? 'Contract'} - Milestone 1`,
                description: 'Initial milestone for contract',
                amount: data.totalAmount,
                dueDate: data.expiresAt ? new Date(data.expiresAt) : null,
                status: MilestoneStatus.PENDING,
              },
            ];

      await tx.milestone.createMany({
        data: milestonesData,
      });

      // 3. Chuyển trạng thái proposal được chọn sang HIRED (atomic guard chống tạo trùng)
      const claimedProposal = await tx.proposal.updateMany({
        where: {
          id: data.proposalId,
          status: ProposalStatus.SUBMITTED,
          deletedAt: null,
        },
        data: {
          status: ProposalStatus.HIRED,
          acceptedAt: now,
          expiresAt: null,
        },
      });
      if (claimedProposal.count === 0) {
        throw ProposalNotActionableException();
      }

      // 4. Giữ chỗ slot trên Job trong transaction để tránh race condition vượt positionsRequired
      const jobInfo = await tx.job.findUnique({
        where: { id: jobId },
        select: { positionsRequired: true },
      });
      const slot = await tx.job.updateMany({
        where: {
          id: jobId,
          positionsFilled: { lt: jobInfo?.positionsRequired ?? 1 },
        },
        data: {
          positionsFilled: { increment: 1 },
        },
      });
      if (slot.count === 0) {
        throw ProposalJobPositionsFilledException();
      }

      const updatedJob =
        typeof tx.job.findUnique === 'function'
          ? await tx.job.findUnique({
              where: { id: jobId },
              select: {
                status: true,
                positionsFilled: true,
                positionsRequired: true,
              },
            })
          : null;

      if (
        updatedJob &&
        updatedJob.status === JobStatus.OPEN &&
        updatedJob.positionsFilled >= updatedJob.positionsRequired
      ) {
        await tx.job.update({
          where: { id: jobId },
          data: { status: JobStatus.IN_PROGRESS },
        });
      }

      // 5. Gửi thông báo cho freelancer
      await tx.notification.create({
        data: {
          userId: freelancerId,
          type: NotificationType.PROPOSAL_ACCEPTED,
          title: 'Your proposal was accepted',
          message: `You have been offered a contract for ${job?.title ?? 'a job'}. Once the initial deposit is funded by the client, you will be invited to sign.`,
          data: {
            href: `/freelancer/contracts/${contract.slug}`,
            contractId: contract.id,
            contractSlug: contract.slug,
            proposalId: data.proposalId,
            jobId,
            jobTitle: job?.title ?? '',
          },
        },
      });

      return {
        ...contract,
        totalAmount: Number(contract.totalAmount),
        clientPlatformFee: Number(contract.clientPlatformFee),
        platformFee:
          contract.platformFee != null ? Number(contract.platformFee) : 0,
      };
    });
  }

  async updateContract(contractId: number, data: UpdateContractBodyType) {
    const contract = await this.prisma.contract.update({
      where: { id: contractId },
      data: {
        ...(data.totalAmount !== undefined && {
          totalAmount: data.totalAmount,
          clientPlatformFee:
            Math.round(Number(data.totalAmount) * 0.03 * 100) / 100,
          platformFee: Math.round(Number(data.totalAmount) * 0.03 * 100) / 100,
        }),
        ...(data.terms !== undefined && { terms: data.terms }),
        ...(data.expiresAt !== undefined && {
          expiresAt: new Date(data.expiresAt),
        }),
      },
    });

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      clientPlatformFee:
        contract.clientPlatformFee != null
          ? Number(contract.clientPlatformFee)
          : 0,
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
    };
  }

  async signContract(contractId: number, role: 'client' | 'freelancer') {
    const isClientSigning = role === 'client';
    const now = new Date();

    const contract = await this.prisma.$transaction(async (tx) => {
      const signedContract = await tx.contract.update({
        where: { id: contractId },
        data: isClientSigning
          ? { signedByClient: true, clientSignedAt: now }
          : { signedByFreelancer: true, freelancerSignedAt: now },
      });

      if (signedContract.signedByClient && signedContract.signedByFreelancer) {
        const updated = await tx.contract.update({
          where: { id: contractId },
          data: {
            signedAt: now,
            status: ContractStatus.ACTIVE,
          },
        });

        const activated = await activateContractLifecycle(tx, contractId);
        return activated ?? updated;
      }

      return signedContract;
    });

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      clientPlatformFee:
        contract.clientPlatformFee != null
          ? Number(contract.clientPlatformFee)
          : 0,
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
    };
  }

  async rejectContract(contractId: number, reason?: string) {
    const now = new Date();
    const contract = await this.prisma.$transaction(async (tx) => {
      const rejectedContract = await tx.contract.update({
        where: { id: contractId },
        data: {
          status: ContractStatus.REJECTED,
          rejectedAt: now,
          rejectReason: reason ?? null,
          holdPaymentIntentId: null,
          holdMilestoneIds: [],
        },
      });

      await tx.proposal.update({
        where: { id: rejectedContract.proposalId },
        data: {
          status: ProposalStatus.SUBMITTED,
        },
      });

      if (typeof tx.job.findUnique === 'function') {
        const job = await tx.job.findUnique({
          where: { id: rejectedContract.jobId },
          select: {
            status: true,
            positionsFilled: true,
            positionsRequired: true,
          },
        });
        if (job && job.positionsFilled > 0) {
          const newFilled = job.positionsFilled - 1;
          await tx.job.update({
            where: { id: rejectedContract.jobId },
            data: {
              positionsFilled: { decrement: 1 },
              ...(job.status === JobStatus.IN_PROGRESS &&
              newFilled < job.positionsRequired
                ? { status: JobStatus.OPEN }
                : {}),
            },
          });
        }
      } else {
        await tx.job.update({
          where: { id: rejectedContract.jobId },
          data: {
            positionsFilled: { decrement: 1 },
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: rejectedContract.clientId,
          type: NotificationType.JOB_ALERT,
          title: 'Contract offer declined',
          message: `The freelancer declined the contract offer for contract #${rejectedContract.id}.${reason ? ` Reason: ${reason}` : ''} Any payment authorization hold on your card has been released automatically.`,
          data: {
            href: `/client/contracts/${rejectedContract.slug}`,
            contractId: rejectedContract.id,
            contractSlug: rejectedContract.slug,
          },
        },
      });

      return rejectedContract;
    });

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      clientPlatformFee:
        contract.clientPlatformFee != null
          ? Number(contract.clientPlatformFee)
          : 0,
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
    };
  }

  async completeContract(contractId: number, jobId: number) {
    const contract = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const completedContract = await tx.contract.update({
        where: { id: contractId },
        data: {
          status: ContractStatus.COMPLETED,
          completedAt: now,
          freelancerFeeStatus: PlatformFeeStatus.PAID,
          freelancerFeePaidAt: now,
        },
      });

      const job = await tx.job.findUnique({
        where: { id: jobId },
        select: { positionsFilled: true, positionsRequired: true },
      });

      const remainingOpenContracts = await tx.contract.count({
        where: {
          jobId,
          deletedAt: null,
          status: {
            notIn: [
              ContractStatus.COMPLETED,
              ContractStatus.CANCELLED,
              ContractStatus.REJECTED,
              ContractStatus.EXPIRED,
            ],
          },
        },
      });

      // Chỉ đóng Job sang COMPLETED khi tất cả vị trí đã tuyển đủ và không còn hợp đồng nào đang mở
      if (
        remainingOpenContracts === 0 &&
        (!job || job.positionsFilled >= job.positionsRequired)
      ) {
        await tx.job.update({
          where: { id: jobId },
          data: { status: JobStatus.COMPLETED },
        });
      }

      if (tx.notification?.createMany) {
        await tx.notification.createMany({
          data: [
            {
              userId: completedContract.clientId,
              type: NotificationType.MILESTONE_COMPLETED,
              title: 'Contract & Job completed',
              message: `Contract #${completedContract.id} has been marked as Completed. You can now leave a review.`,
              data: {
                href: `/client/contracts/${completedContract.slug}`,
                contractId: completedContract.id,
                contractSlug: completedContract.slug,
                jobId: completedContract.jobId,
              },
            },
            {
              userId: completedContract.freelancerId,
              type: NotificationType.MILESTONE_COMPLETED,
              title: 'Contract & Job completed',
              message: `Contract #${completedContract.id} has been marked as Completed by the client. You can now leave a review.`,
              data: {
                href: `/freelancer/contracts/${completedContract.slug}`,
                contractId: completedContract.id,
                contractSlug: completedContract.slug,
                jobId: completedContract.jobId,
              },
            },
          ],
        });
      }

      return completedContract;
    });

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
    };
  }

  async cancelContract(contractId: number) {
    const contract = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.contract.findUnique({
        where: { id: contractId },
        select: {
          id: true,
          jobId: true,
          proposalId: true,
          status: true,
        },
      });

      const updatedContract = await tx.contract.update({
        where: { id: contractId },
        data: {
          status: ContractStatus.CANCELLED,
          holdPaymentIntentId: null,
          holdMilestoneIds: [],
        },
      });

      if (existing) {
        await tx.proposal.update({
          where: { id: existing.proposalId },
          data: {
            status: ProposalStatus.REJECTED,
          },
        });

        const job = await tx.job.findUnique({
          where: { id: existing.jobId },
          select: {
            id: true,
            status: true,
            positionsFilled: true,
            positionsRequired: true,
          },
        });

        if (job && job.positionsFilled > 0) {
          const newFilled = job.positionsFilled - 1;
          await tx.job.update({
            where: { id: existing.jobId },
            data: {
              positionsFilled: { decrement: 1 },
              ...(job.status === JobStatus.IN_PROGRESS &&
              newFilled < job.positionsRequired
                ? { status: JobStatus.OPEN }
                : {}),
            },
          });
        }
      }

      return updatedContract;
    });

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      clientPlatformFee:
        contract.clientPlatformFee != null
          ? Number(contract.clientPlatformFee)
          : 0,
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
    };
  }

  async findExpiredPendingContracts(now = new Date()) {
    return this.prisma.contract.findMany({
      where: {
        deletedAt: null,
        status: {
          in: [ContractStatus.AWAITING_PAYMENT, ContractStatus.PENDING_SIGN],
        },
        expiresAt: {
          not: null,
          lt: now,
        },
      },
      select: {
        id: true,
        slug: true,
        clientId: true,
        freelancerId: true,
        jobId: true,
        proposalId: true,
        status: true,
        holdPaymentIntentId: true,
      },
    });
  }

  async expireContract(contractId: number) {
    const expired = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.contract.findUnique({
        where: { id: contractId },
        select: {
          id: true,
          slug: true,
          clientId: true,
          freelancerId: true,
          jobId: true,
          proposalId: true,
          status: true,
        },
      });
      if (
        !existing ||
        (existing.status !== ContractStatus.AWAITING_PAYMENT &&
          existing.status !== ContractStatus.PENDING_SIGN)
      ) {
        return null;
      }

      const updatedContract = await tx.contract.update({
        where: { id: contractId },
        data: {
          status: ContractStatus.EXPIRED,
          holdPaymentIntentId: null,
          holdMilestoneIds: [],
        },
      });

      await tx.proposal.update({
        where: { id: existing.proposalId },
        data: {
          status: ProposalStatus.EXPIRED,
        },
      });

      const job = await tx.job.findUnique({
        where: { id: existing.jobId },
        select: {
          status: true,
          positionsFilled: true,
          positionsRequired: true,
        },
      });
      if (job && job.positionsFilled > 0) {
        const newFilled = job.positionsFilled - 1;
        await tx.job.update({
          where: { id: existing.jobId },
          data: {
            positionsFilled: { decrement: 1 },
            ...(job.status === JobStatus.IN_PROGRESS &&
            newFilled < job.positionsRequired
              ? { status: JobStatus.OPEN }
              : {}),
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: existing.clientId,
          type: NotificationType.JOB_ALERT,
          title: 'Contract expired',
          message: `Contract #${existing.id} expired before signing was completed. Any payment hold on your card has been released without charge.`,
          data: {
            href: `/client/contracts/${existing.slug}`,
            contractId: existing.id,
            contractSlug: existing.slug,
          },
        },
      });

      return updatedContract;
    });

    if (!expired) return null;

    return {
      ...expired,
      totalAmount: Number(expired.totalAmount),
      clientPlatformFee:
        expired.clientPlatformFee != null
          ? Number(expired.clientPlatformFee)
          : 0,
      platformFee:
        expired.platformFee != null ? Number(expired.platformFee) : 0,
    };
  }

  async getContractList(
    query: GetContractListQueryType,
    filter: { userId?: number; role?: 'client' | 'freelancer' },
  ) {
    const page = Number(query.page) > 0 ? Number(query.page) : 1;
    const limit = Number(query.limit) > 0 ? Number(query.limit) : 10;
    const { status, proposalId } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ContractWhereInput = {
      deletedAt: null,
      ...(status && { status: status as ContractStatus }),
      ...(proposalId && { proposalId }),
      ...(filter.userId &&
        filter.role === 'client' && { clientId: filter.userId }),
      ...(filter.userId &&
        filter.role === 'freelancer' && { freelancerId: filter.userId }),
    };

    const [contracts, totalItems] = await this.prisma.$transaction([
      this.prisma.contract.findMany({
        where,
        select: contractDetailSelect,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.contract.count({ where }),
    ]);

    return {
      data: contracts.map((c) => ({
        ...c,
        totalAmount: Number(c.totalAmount),
        clientPlatformFee:
          c.clientPlatformFee != null ? Number(c.clientPlatformFee) : 0,
        platformFee: c.platformFee != null ? Number(c.platformFee) : 0,
        milestones: c.milestones?.map((m) => ({
          ...m,
          amount: Number(m.amount),
        })),
      })),
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
      page,
      limit,
    };
  }

  async getContractDetail(contractId: number) {
    const contract = await this.prisma.contract.findFirst({
      where: { id: contractId, deletedAt: null },
      select: contractDetailSelect,
    });

    if (!contract) return null;

    return {
      ...contract,
      totalAmount: Number(contract.totalAmount),
      clientPlatformFee:
        contract.clientPlatformFee != null
          ? Number(contract.clientPlatformFee)
          : 0,
      platformFee:
        contract.platformFee != null ? Number(contract.platformFee) : 0,
      milestones: contract.milestones?.map((m) => ({
        ...m,
        amount: Number(m.amount),
      })),
    };
  }

  async activateContractLifecycle(
    tx: Prisma.TransactionClient,
    contractId: number,
  ) {
    return activateContractLifecycle(tx, contractId);
  }

  async syncContractAndJobCompletion(
    tx: Prisma.TransactionClient,
    contractId: number,
  ): Promise<boolean> {
    return syncContractAndJobCompletion(tx, contractId);
  }
}

/**
 * Kích hoạt hợp đồng khi cả 2 bên đã ký và cả 2 bên đã thanh toán phí nền tảng:
 * - Chuyển contract.status sang ACTIVE.
 * - Đối với job SINGLE: các proposal còn lại (SUBMITTED) chuyển sang REJECTED; job chuyển sang IN_PROGRESS.
 * - Đối với job MULTIPLE: nếu positionsFilled >= positionsRequired thì các proposal còn lại chuyển sang EXPIRED; job chuyển sang IN_PROGRESS.
 */
export async function activateContractLifecycle(
  tx: Prisma.TransactionClient,
  contractId: number,
) {
  const contract = await tx.contract.findUnique({
    where: { id: contractId },
    select: {
      id: true,
      jobId: true,
      proposalId: true,
      status: true,
    },
  });

  if (!contract) return null;

  const activatedContract = await tx.contract.update({
    where: { id: contractId },
    data: {
      status: ContractStatus.ACTIVE,
    },
  });

  const job = await tx.job.findUnique({
    where: { id: contract.jobId },
    select: {
      id: true,
      hiringType: true,
      positionsFilled: true,
      positionsRequired: true,
    },
  });

  if (job) {
    const now = new Date();
    if (job.hiringType === HiringType.SINGLE) {
      await tx.proposal.updateMany({
        where: {
          jobId: job.id,
          id: { not: contract.proposalId },
          deletedAt: null,
          status: {
            in: [ProposalStatus.SUBMITTED],
          },
        },
        data: {
          status: ProposalStatus.REJECTED,
          rejectedAt: now,
          expiresAt: null,
        },
      });

      await tx.job.update({
        where: { id: job.id },
        data: { status: JobStatus.IN_PROGRESS },
      });
    } else if (job.hiringType === HiringType.MULTIPLE) {
      if (job.positionsFilled >= job.positionsRequired) {
        await tx.proposal.updateMany({
          where: {
            jobId: job.id,
            id: { not: contract.proposalId },
            deletedAt: null,
            status: {
              in: [ProposalStatus.SUBMITTED],
            },
          },
          data: {
            status: ProposalStatus.EXPIRED,
            expiresAt: null,
          },
        });

        await tx.job.update({
          where: { id: job.id },
          data: { status: JobStatus.IN_PROGRESS },
        });
      }
    }
  }

  return activatedContract;
}

/**
 * Kiểm tra khi một milestone vừa được release (hoặc settled):
 * - Nếu tất cả milestone đều đã bị REFUND (không có milestone nào được giải ngân):
 *   tự động cập nhật hợp đồng sang CANCELLED.
 * - Nếu tất cả milestone đã giải ngân / xử lý xong và có ít nhất 1 milestone đã RELEASED:
 *   cập nhật trạng thái phí sàn freelancer (PAID), thông báo cho client có thể hoàn thành hợp đồng.
 *   (Hợp đồng vẫn giữ ACTIVE để Client chủ động nghiệm thu và bấm "Hoàn thành hợp đồng" / completeContract).
 */
export async function syncContractAndJobCompletion(
  tx: Prisma.TransactionClient,
  contractId: number,
): Promise<boolean> {
  const contract = await tx.contract.findUnique({
    where: { id: contractId },
    select: {
      id: true,
      slug: true,
      jobId: true,
      proposalId: true,
      clientId: true,
      freelancerId: true,
      status: true,
      freelancerFeePaidAt: true,
      job: {
        select: {
          id: true,
          title: true,
          status: true,
          hiringType: true,
          positionsFilled: true,
          positionsRequired: true,
        },
      },
    },
  });

  if (
    !contract ||
    contract.status === ContractStatus.COMPLETED ||
    contract.status === ContractStatus.CANCELLED ||
    contract.status === ContractStatus.REJECTED ||
    contract.status === ContractStatus.EXPIRED
  ) {
    return false;
  }

  const milestones = await tx.milestone.findMany({
    where: {
      contractId,
      deletedAt: null,
    },
    select: {
      id: true,
      paymentStatus: true,
    },
  });

  if (milestones.length === 0) return false;

  const releasedCount = milestones.filter(
    (m) => m.paymentStatus === MilestonePaymentStatus.RELEASED,
  ).length;
  const unsettledCount = milestones.filter(
    (m) =>
      m.paymentStatus !== MilestonePaymentStatus.RELEASED &&
      m.paymentStatus !== MilestonePaymentStatus.REFUNDED,
  ).length;

  if (unsettledCount > 0) {
    return false;
  }

  // Nếu tất cả milestone đều đã bị REFUND (không có milestone nào được giải ngân),
  // tự động cập nhật hợp đồng sang CANCELLED để tránh bế tắc vĩnh viễn ở trạng thái ACTIVE.
  if (releasedCount === 0) {
    await tx.contract.update({
      where: { id: contractId },
      data: {
        status: ContractStatus.CANCELLED,
      },
    });

    await tx.proposal.update({
      where: { id: contract.proposalId },
      data: {
        status: ProposalStatus.REJECTED,
      },
    });

    if (contract.job && contract.job.positionsFilled > 0) {
      const newFilled = contract.job.positionsFilled - 1;
      await tx.job.update({
        where: { id: contract.jobId },
        data: {
          positionsFilled: { decrement: 1 },
          ...(contract.job.status === JobStatus.IN_PROGRESS &&
          newFilled < contract.job.positionsRequired
            ? { status: JobStatus.OPEN }
            : {}),
        },
      });
    }

    return false;
  }

  const now = new Date();

  // Cập nhật trạng thái thanh toán phí sàn của freelancer sang PAID
  await tx.contract.update({
    where: { id: contractId },
    data: {
      freelancerFeeStatus: PlatformFeeStatus.PAID,
      freelancerFeePaidAt: contract.freelancerFeePaidAt ?? now,
    },
  });

  // Gửi thông báo cho Client biết tất cả milestone đã giải ngân, có thể vào nghiệm thu & hoàn thành hợp đồng
  if (tx.notification?.createMany) {
    await tx.notification.createMany({
      data: [
        {
          userId: contract.clientId,
          type: NotificationType.MILESTONE_COMPLETED,
          title: 'All milestones settled',
          message: `All milestones under contract #${contract.id} ("${contract.job.title}") have been settled. You can now complete the contract and leave a review.`,
          data: {
            href: `/client/contracts/${contract.slug}`,
            contractId: contract.id,
            contractSlug: contract.slug,
            jobId: contract.jobId,
          },
        },
      ],
    });
  }

  return false;
}
