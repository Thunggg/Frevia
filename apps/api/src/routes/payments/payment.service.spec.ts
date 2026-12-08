/* eslint-disable @typescript-eslint/unbound-method */
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  ContractStatus,
  MilestonePaymentStatus,
  MilestoneStatus,
  PlatformFeeStatus,
  Prisma,
  TransactionType,
} from '@prisma/client';
import { RoleName } from '@shared/types';
import { PaymentRepository } from './payment.repo';
import { PaymentService } from './payment.service';
import { CacheService } from '../../shared/services/cache.service';
import { StripeService } from '../../shared/services/stripe.service';

describe('PaymentService', () => {
  let service: PaymentService;
  const mockContractPdfService = {
    generateAndSaveContractPdf: jest.fn().mockResolvedValue({ id: 1 }),
  };
  let repo: jest.Mocked<PaymentRepository>;
  let stripeService: jest.Mocked<StripeService>;

  const mockUser = {
    id: 1,
    email: 'client@example.com',
    fullName: 'Client User',
    stripeCustomerId: 'cus_123',
    stripeAccountId: null as string | null,
    stripeOnboardingCompleted: false,
  };

  const mockFreelancer = {
    id: 2,
    email: 'freelancer@example.com',
    fullName: 'Freelancer User',
    stripeCustomerId: null,
    stripeAccountId: 'acct_freelancer_123',
    stripeOnboardingCompleted: true,
  };

  const mockContract = {
    id: 10,
    slug: 'ctr-10',
    jobId: 100,
    clientId: 1,
    freelancerId: 2,
    status: 'ACTIVE',
    signedByClient: true,
    signedByFreelancer: true,
    totalAmount: new Prisma.Decimal(1000.0),
    platformFee: new Prisma.Decimal(10.0),
    platformFeeStatus: PlatformFeeStatus.UNPAID,
    platformFeePaidAt: null,
    clientFeeStatus: PlatformFeeStatus.UNPAID,
    freelancerFeeStatus: PlatformFeeStatus.UNPAID,
    client: { id: 1, email: 'client@example.com', stripeCustomerId: 'cus_123' },
    freelancer: mockFreelancer,
  };

  const mockMilestone = {
    id: 20,
    contractId: 10,
    title: 'Milestone 1',
    amount: new Prisma.Decimal(250.0),
    status: MilestoneStatus.IN_PROGRESS,
    paymentStatus: MilestonePaymentStatus.PENDING,
    contract: mockContract,
  };

  beforeEach(() => {
    repo = {
      findUserById: jest.fn(),
      updateUserStripe: jest.fn(),
      findContractById: jest.fn(),
      setContractHoldIntent: jest.fn(),
      clearContractHold: jest.fn(),
      markContractHoldAuthorized: jest.fn(),
      finalizeContractHoldCaptured: jest.fn(),
      markContractHoldCanceled: jest.fn(),
      findMilestoneById: jest.fn(),
      updateMilestonePaymentStatus: jest.fn(),
      findDisputeById: jest.fn(),
      updateDisputeStatus: jest.fn(),
      createTransaction: jest.fn(),
      findTransactionByPaymentIntentId: jest.fn(),
      findTransactionBySessionId: jest.fn(),
      findEscrowDepositTransaction: jest.fn(),
      findContractEscrowDeposits: jest.fn(),
      updateAllContractMilestonesPaymentStatus: jest.fn(),
      updateTransactionStatus: jest.fn(),
      getTransactions: jest.fn(),
      checkAndCompleteFreelancerFee: jest.fn(),
      syncContractCompletion: jest.fn().mockResolvedValue(false),
      findSubmittedMilestonesForAutoRelease: jest.fn(),
      applyAutoReleaseTransaction: jest.fn(),
      findCandidateOverdueMilestones: jest.fn(),
      markMilestoneLateAndNotify: jest.fn(),
      applyManualReleaseTransaction: jest.fn().mockResolvedValue({
        released: true,
        contractCompleted: false,
      }),
      applyMilestoneRefundTransaction: jest.fn().mockResolvedValue({
        refunded: true,
        contractCompleted: false,
      }),
      approvePendingSubmissionsForMilestone: jest.fn().mockResolvedValue(0),
    } as unknown as jest.Mocked<PaymentRepository>;

    stripeService = {
      createCustomer: jest.fn(),
      createExpressAccount: jest.fn(),
      createAccountLink: jest.fn(),
      getAccount: jest.fn(),
      createPaymentIntent: jest.fn(),
      retrievePaymentIntent: jest.fn(),
      capturePaymentIntent: jest.fn(),
      cancelPaymentIntent: jest.fn(),
      createTransfer: jest.fn(),
      createRefund: jest.fn(),
      constructWebhookEvent: jest.fn(),
      createSetupIntent: jest.fn(),
      retrievePaymentMethod: jest.fn(),
      setDefaultPaymentMethod: jest.fn(),
      detachPaymentMethod: jest.fn(),
    } as unknown as jest.Mocked<StripeService>;

    service = new PaymentService(
      repo,
      stripeService,
      mockContractPdfService as any,
    );
  });

  describe('getOnboardingLink', () => {
    it('creates new stripe express account if user does not have one and returns onboarding link', async () => {
      repo.findUserById.mockResolvedValue({
        ...mockUser,
        stripeAccountId: null,
      } as any);
      stripeService.createExpressAccount.mockResolvedValue({
        id: 'acct_new_123',
      } as any);
      repo.updateUserStripe.mockResolvedValue({} as any);
      stripeService.createAccountLink.mockResolvedValue({
        url: 'https://connect.stripe.com/setup/s/123',
      } as any);

      const result = await service.getOnboardingLink(1);

      expect(stripeService.createExpressAccount).toHaveBeenCalledWith(
        'client@example.com',
      );
      expect(repo.updateUserStripe).toHaveBeenCalledWith(1, {
        stripeAccountId: 'acct_new_123',
      });
      expect(stripeService.createAccountLink).toHaveBeenCalledWith(
        'acct_new_123',
        expect.any(String),
        expect.any(String),
      );
      expect(result).toEqual({
        onboardingUrl: 'https://connect.stripe.com/setup/s/123',
      });
    });

    it('reuses existing stripe account if user already has one', async () => {
      repo.findUserById.mockResolvedValue({
        ...mockFreelancer,
      } as any);
      stripeService.getAccount.mockResolvedValue({
        id: 'acct_freelancer_123',
        country: 'US',
        details_submitted: true,
      } as any);
      stripeService.createAccountLink.mockResolvedValue({
        url: 'https://connect.stripe.com/setup/s/existing',
      } as any);

      const result = await service.getOnboardingLink(2);

      expect(stripeService.createExpressAccount).not.toHaveBeenCalled();
      expect(stripeService.createAccountLink).toHaveBeenCalledWith(
        'acct_freelancer_123',
        expect.any(String),
        expect.any(String),
      );
      expect(result).toEqual({
        onboardingUrl: 'https://connect.stripe.com/setup/s/existing',
      });
    });

    it('throws ForbiddenException if user not found', async () => {
      repo.findUserById.mockResolvedValue(null);

      await expect(service.getOnboardingLink(999)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('getConnectStatus', () => {
    it('returns not connected if user has no stripeAccountId', async () => {
      repo.findUserById.mockResolvedValue({
        ...mockUser,
        stripeAccountId: null,
      } as any);

      const status = await service.getConnectStatus(1);

      expect(status).toEqual({
        isConnected: false,
        payoutsEnabled: false,
        chargesEnabled: false,
        stripeAccountId: null,
      });
    });

    it('returns retrieved account status and syncs onboarding completed flag', async () => {
      repo.findUserById.mockResolvedValue({
        ...mockFreelancer,
        stripeOnboardingCompleted: false,
      } as any);
      stripeService.getAccount.mockResolvedValue({
        id: 'acct_freelancer_123',
        payouts_enabled: true,
        charges_enabled: true,
      } as any);
      repo.updateUserStripe.mockResolvedValue({} as any);

      const status = await service.getConnectStatus(2);

      expect(status.isConnected).toBe(true);
      expect(status.payoutsEnabled).toBe(true);
      expect(repo.updateUserStripe).toHaveBeenCalledWith(2, {
        stripeOnboardingCompleted: true,
      });
    });
  });

  describe('createContractHoldIntent', () => {
    const awaitingContract = {
      ...mockContract,
      status: ContractStatus.AWAITING_PAYMENT,
      signedByClient: false,
      signedByFreelancer: false,
      holdPaymentIntentId: null,
      holdMilestoneIds: [],
      expiresAt: new Date(Date.now() + 86400000),
      milestones: [
        {
          id: 20,
          title: 'Milestone 1',
          amount: new Prisma.Decimal(250),
          status: MilestoneStatus.PENDING,
          paymentStatus: MilestonePaymentStatus.PENDING,
        },
        {
          id: 21,
          title: 'Milestone 2',
          amount: new Prisma.Decimal(750),
          status: MilestoneStatus.PENDING,
          paymentStatus: MilestonePaymentStatus.PENDING,
        },
      ],
    };

    it('creates manual-capture payment intent for selected milestones plus 3% contract fee', async () => {
      repo.findContractById.mockResolvedValue(awaitingContract as any);
      stripeService.createPaymentIntent.mockResolvedValue({
        id: 'pi_hold_123',
        client_secret: 'pi_hold_secret',
        status: 'requires_payment_method',
      } as any);
      repo.setContractHoldIntent.mockResolvedValue({} as any);
      repo.createTransaction.mockResolvedValue({} as any);

      const result = await service.createContractHoldIntent(1, 10, [20]);

      // 250 + (1000 * 3% = 30) = 280 -> 28000 cents with captureMethod: 'manual'
      expect(stripeService.createPaymentIntent).toHaveBeenCalledWith(
        expect.objectContaining({
          amountInCents: 28000,
          captureMethod: 'manual',
          metadata: expect.objectContaining({
            type: 'CONTRACT_HOLD',
            contractId: '10',
            milestoneIds: '20',
          }),
        }),
      );
      expect(repo.setContractHoldIntent).toHaveBeenCalledWith({
        contractId: 10,
        paymentIntentId: 'pi_hold_123',
        milestoneIds: [20],
        clientPlatformFee: 30,
      });
      expect(result).toEqual({
        clientSecret: 'pi_hold_secret',
        paymentIntentId: 'pi_hold_123',
        amount: 280,
        milestonesAmount: 250,
        platformFeeAmount: 30,
        currency: 'usd',
        milestoneIds: [20],
        status: 'requires_payment_method',
        authorized: false,
      });
    });

    it('immediately authorizes hold when a saved payment method is provided', async () => {
      repo.findContractById.mockResolvedValue(awaitingContract as any);
      stripeService.retrievePaymentMethod.mockResolvedValue({
        id: 'pm_saved_4242',
        customer: 'cus_123',
      } as any);
      stripeService.createPaymentIntent.mockResolvedValue({
        id: 'pi_hold_saved',
        client_secret: 'pi_hold_saved_secret',
        status: 'requires_capture',
      } as any);
      repo.setContractHoldIntent.mockResolvedValue({} as any);
      repo.createTransaction.mockResolvedValue({} as any);
      repo.markContractHoldAuthorized.mockResolvedValue({} as any);

      const result = await service.createContractHoldIntent(
        1,
        10,
        [20],
        'pm_saved_4242',
      );

      expect(stripeService.createPaymentIntent).toHaveBeenCalledWith(
        expect.objectContaining({
          amountInCents: 28000,
          customerId: 'cus_123',
          paymentMethodId: 'pm_saved_4242',
          offSessionConfirm: true,
          captureMethod: 'manual',
        }),
      );
      expect(repo.markContractHoldAuthorized).toHaveBeenCalledWith({
        contractId: 10,
        paymentIntentId: 'pi_hold_saved',
        milestoneIds: [20],
      });
      expect(result.authorized).toBe(true);
      expect(result.status).toBe('requires_capture');
    });

    it('throws BadRequestException when milestoneIds is empty', async () => {
      repo.findContractById.mockResolvedValue(awaitingContract as any);

      await expect(service.createContractHoldIntent(1, 10, [])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws UnprocessableEntityException when contract is not AWAITING_PAYMENT', async () => {
      repo.findContractById.mockResolvedValue({
        ...awaitingContract,
        status: ContractStatus.PENDING_SIGN,
      } as any);

      await expect(
        service.createContractHoldIntent(1, 10, [20]),
      ).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('captureContractHold', () => {
    it('captures requires_capture payment intent and finalizes held milestones', async () => {
      stripeService.retrievePaymentIntent.mockResolvedValue({
        id: 'pi_hold_123',
        status: 'requires_capture',
        amount: 28000,
        metadata: {
          type: 'CONTRACT_HOLD',
          contractId: '10',
          milestoneIds: '20',
          milestonesAmount: '250',
          clientFeeAmount: '30',
        },
      } as any);
      stripeService.capturePaymentIntent.mockResolvedValue({
        id: 'pi_hold_123',
        status: 'succeeded',
        amount: 28000,
        metadata: {
          type: 'CONTRACT_HOLD',
          contractId: '10',
          milestoneIds: '20',
          milestonesAmount: '250',
          clientFeeAmount: '30',
        },
      } as any);
      repo.findTransactionByPaymentIntentId.mockResolvedValue({ id: 5 } as any);
      repo.findContractById.mockResolvedValue(mockContract as any);
      repo.finalizeContractHoldCaptured.mockResolvedValue({} as any);

      const result = await service.captureContractHold('pi_hold_123');

      expect(stripeService.capturePaymentIntent).toHaveBeenCalledWith(
        'pi_hold_123',
      );
      expect(repo.finalizeContractHoldCaptured).toHaveBeenCalledWith({
        contractId: 10,
        paymentIntentId: 'pi_hold_123',
        milestoneIds: [20],
        milestonesAmount: 250,
        clientFeeAmount: 30,
      });
      expect(result.success).toBe(true);
      expect(result.status).toBe('succeeded');
    });

    it('throws InternalServerErrorException when Stripe capture throws', async () => {
      stripeService.retrievePaymentIntent.mockRejectedValue(
        new Error('Stripe network error'),
      );

      await expect(service.captureContractHold('pi_hold_fail')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('cancelContractHold', () => {
    it('cancels uncaptured hold payment intent and updates contract/transaction state', async () => {
      stripeService.retrievePaymentIntent.mockResolvedValue({
        id: 'pi_hold_123',
        status: 'requires_capture',
        metadata: { contractId: '10' },
      } as any);
      stripeService.cancelPaymentIntent.mockResolvedValue({
        id: 'pi_hold_123',
        status: 'canceled',
      } as any);
      repo.findTransactionByPaymentIntentId.mockResolvedValue({ id: 5 } as any);
      repo.markContractHoldCanceled.mockResolvedValue({} as any);

      const result = await service.cancelContractHold(
        'pi_hold_123',
        'Freelancer rejected',
      );

      expect(stripeService.cancelPaymentIntent).toHaveBeenCalledWith(
        'pi_hold_123',
      );
      expect(repo.markContractHoldCanceled).toHaveBeenCalledWith({
        contractId: 10,
        paymentIntentId: 'pi_hold_123',
        reason: 'Freelancer rejected',
      });
      expect(result.status).toBe('canceled');
    });
  });

  describe('releaseMilestone', () => {
    it('transfers escrow amount to freelancer when milestone is funded and freelancer is onboarded', async () => {
      repo.findMilestoneById.mockResolvedValue({
        ...mockMilestone,
        paymentStatus: MilestonePaymentStatus.FUNDED,
      } as any);
      stripeService.createTransfer.mockResolvedValue({
        id: 'tr_payout_123',
      } as any);
      repo.applyManualReleaseTransaction.mockResolvedValue({
        released: true,
        contractCompleted: false,
      });

      const result = await service.releaseMilestone(1, 10, 20);

      expect(result.success).toBe(true);
      expect(result.transferId).toBe('tr_payout_123');
      expect(stripeService.createTransfer).toHaveBeenCalledWith({
        amountInCents: 23750,
        currency: 'usd',
        destination: 'acct_freelancer_123',
        transferGroup: 'contract_10',
        idempotencyKey: 'release-milestone-20',
        metadata: expect.any(Object),
      });
      expect(repo.applyManualReleaseTransaction).toHaveBeenCalledWith({
        contractId: 10,
        milestoneId: 20,
        freelancerId: 2,
        transferId: 'tr_payout_123',
        payoutAmount: 237.5,
        feeAmount: 12.5,
      });
    });

    it('throws UnprocessableEntityException if milestone is not funded', async () => {
      repo.findMilestoneById.mockResolvedValue({
        ...mockMilestone,
        paymentStatus: MilestonePaymentStatus.PENDING,
      } as any);

      await expect(service.releaseMilestone(1, 10, 20)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('throws UnprocessableEntityException if freelancer has no connected stripe account', async () => {
      repo.findMilestoneById.mockResolvedValue({
        ...mockMilestone,
        paymentStatus: MilestonePaymentStatus.FUNDED,
        contract: {
          ...mockContract,
          freelancer: {
            ...mockFreelancer,
            stripeAccountId: null,
          },
        },
      } as any);

      await expect(service.releaseMilestone(1, 10, 20)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });
  });

  describe('handleWebhook', () => {
    it('handles payment_intent.amount_capturable_updated for manual contract hold', async () => {
      stripeService.constructWebhookEvent.mockReturnValue({
        type: 'payment_intent.amount_capturable_updated',
        data: {
          object: {
            id: 'pi_hold_123',
            metadata: {
              type: 'CONTRACT_HOLD',
              contractId: '10',
              milestoneIds: '20',
            },
          },
        },
      } as any);
      repo.markContractHoldAuthorized.mockResolvedValue({} as any);

      const result = await service.handleWebhook(
        Buffer.from('payload'),
        'sig_123',
      );

      expect(result).toEqual({ received: true });
      expect(repo.markContractHoldAuthorized).toHaveBeenCalledWith({
        contractId: 10,
        paymentIntentId: 'pi_hold_123',
        milestoneIds: [20],
      });
    });

    it('handles payment_intent.canceled by releasing held contract metadata', async () => {
      stripeService.constructWebhookEvent.mockReturnValue({
        type: 'payment_intent.canceled',
        data: {
          object: {
            id: 'pi_hold_123',
            cancellation_reason: 'requested_by_customer',
            metadata: {
              type: 'CONTRACT_HOLD',
              contractId: '10',
            },
          },
        },
      } as any);
      repo.markContractHoldCanceled.mockResolvedValue({} as any);

      const result = await service.handleWebhook(
        Buffer.from('payload'),
        'sig_123',
      );

      expect(result).toEqual({ received: true });
      expect(repo.markContractHoldCanceled).toHaveBeenCalledWith({
        contractId: 10,
        paymentIntentId: 'pi_hold_123',
        reason: 'requested_by_customer',
      });
    });

    it('handles payment_intent.succeeded for escrow deposit', async () => {
      stripeService.constructWebhookEvent.mockReturnValue({
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_escrow_123',
            metadata: {
              type: TransactionType.ESCROW_DEPOSIT,
              milestoneId: '20',
            },
          },
        },
      } as any);
      repo.findTransactionByPaymentIntentId.mockResolvedValue({
        id: 102,
      } as any);
      repo.updateTransactionStatus.mockResolvedValue({} as any);
      repo.updateMilestonePaymentStatus.mockResolvedValue({} as any);

      const result = await service.handleWebhook(
        Buffer.from('payload'),
        'sig_123',
      );

      expect(result).toEqual({ received: true });
      expect(repo.updateMilestonePaymentStatus).toHaveBeenCalledWith(
        20,
        MilestonePaymentStatus.FUNDED,
      );
    });

    it('skips duplicate Stripe webhook event IDs when CacheService is present', async () => {
      const cache = new CacheService();
      const cachedService = new PaymentService(
        repo,
        stripeService,
        mockContractPdfService as any,
        undefined,
        cache,
      );
      stripeService.constructWebhookEvent.mockReturnValue({
        id: 'evt_duplicate_123',
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_escrow_dup',
            metadata: {
              type: TransactionType.ESCROW_DEPOSIT,
              milestoneId: '20',
            },
          },
        },
      } as any);
      repo.findTransactionByPaymentIntentId.mockResolvedValue({
        id: 102,
      } as any);
      repo.updateTransactionStatus.mockResolvedValue({} as any);
      repo.updateMilestonePaymentStatus.mockResolvedValue({} as any);

      await expect(
        cachedService.handleWebhook(Buffer.from('payload'), 'sig_123'),
      ).resolves.toEqual({ received: true });
      await expect(
        cachedService.handleWebhook(Buffer.from('payload'), 'sig_123'),
      ).resolves.toEqual({ received: true });

      expect(repo.updateMilestonePaymentStatus).toHaveBeenCalledTimes(1);
    });
  });

  describe('getTransactions', () => {
    it('filters by userId for non-admin roles', async () => {
      repo.getTransactions.mockResolvedValue({
        data: [],
        totalItems: 0,
        totalPages: 0,
        page: 1,
        limit: 10,
      } as any);

      await service.getTransactions(1, RoleName.CLIENT, { page: 1, limit: 10 });

      expect(repo.getTransactions).toHaveBeenCalledWith(
        { page: 1, limit: 10 },
        { userId: 1 },
      );
    });

    it('queries all transactions without userId filter for admin role', async () => {
      repo.getTransactions.mockResolvedValue({
        data: [],
        totalItems: 0,
        totalPages: 0,
        page: 1,
        limit: 10,
      } as any);

      await service.getTransactions(999, RoleName.ADMIN, {
        page: 1,
        limit: 10,
      });

      expect(repo.getTransactions).toHaveBeenCalledWith(
        { page: 1, limit: 10 },
        {},
      );
    });
  });

  describe('payment method management', () => {
    it('updates the default payment method when owned by the user customer', async () => {
      repo.findUserById.mockResolvedValue({ ...mockUser } as any);
      stripeService.retrievePaymentMethod.mockResolvedValue({
        id: 'pm_new',
        customer: 'cus_123',
      } as any);
      stripeService.setDefaultPaymentMethod.mockResolvedValue({} as any);

      const res = await service.setDefaultPaymentMethod(1, 'pm_new');

      expect(stripeService.setDefaultPaymentMethod).toHaveBeenCalledWith(
        'cus_123',
        'pm_new',
      );
      expect(res.success).toBe(true);
    });

    it('detaches a saved payment method owned by the user', async () => {
      repo.findUserById.mockResolvedValue({ ...mockUser } as any);
      stripeService.retrievePaymentMethod.mockResolvedValue({
        id: 'pm_old',
        customer: 'cus_123',
      } as any);
      stripeService.detachPaymentMethod.mockResolvedValue({} as any);

      const res = await service.removePaymentMethod(1, 'pm_old');

      expect(stripeService.detachPaymentMethod).toHaveBeenCalledWith('pm_old');
      expect(res.success).toBe(true);
    });
  });

  describe('business logic safeguards', () => {
    it('rejects createContractHoldIntent when active milestones sum does not equal contract totalAmount', async () => {
      repo.findContractById.mockResolvedValue({
        ...mockContract,
        status: ContractStatus.AWAITING_PAYMENT,
        expiresAt: new Date(Date.now() + 86400000),
        milestones: [
          {
            id: 20,
            title: 'Milestone 1',
            amount: new Prisma.Decimal(300),
            status: MilestoneStatus.PENDING,
            paymentStatus: MilestonePaymentStatus.PENDING,
          },
        ],
      } as any);

      await expect(
        service.createContractHoldIntent(1, 10, [20]),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(stripeService.createPaymentIntent).not.toHaveBeenCalled();
    });

    it('rejects releaseMilestone when contract is not ACTIVE or milestone is still PENDING', async () => {
      repo.findMilestoneById.mockResolvedValueOnce({
        ...mockMilestone,
        paymentStatus: MilestonePaymentStatus.FUNDED,
        contract: { ...mockContract, status: ContractStatus.CANCELLED },
      } as any);
      await expect(service.releaseMilestone(1, 10, 20)).rejects.toThrow(
        UnprocessableEntityException,
      );

      repo.findMilestoneById.mockResolvedValueOnce({
        ...mockMilestone,
        status: MilestoneStatus.PENDING,
        paymentStatus: MilestonePaymentStatus.FUNDED,
      } as any);
      await expect(service.releaseMilestone(1, 10, 20)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(stripeService.createTransfer).not.toHaveBeenCalled();
    });

    it('prevents duplicate Transaction rows when concurrent releaseMilestone claims 0 rows', async () => {
      repo.findMilestoneById.mockResolvedValue({
        ...mockMilestone,
        paymentStatus: MilestonePaymentStatus.FUNDED,
      } as any);
      stripeService.createTransfer.mockResolvedValue({ id: 'tr_123' } as any);
      repo.applyManualReleaseTransaction.mockResolvedValue({
        released: false,
        contractCompleted: false,
      });

      await expect(service.releaseMilestone(1, 10, 20)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(repo.createTransaction).not.toHaveBeenCalled();
    });

    it('validates freelancer onboarding before issuing client refund in executeDisputeSettlementPayout', async () => {
      repo.findContractEscrowDeposits.mockResolvedValue([
        {
          id: 50,
          stripePaymentIntentId: 'pi_dep_1',
          milestoneId: 20,
          metadata: { milestoneIds: [20] },
        },
      ] as any);
      repo.findUserById.mockResolvedValue({
        ...mockFreelancer,
        stripeOnboardingCompleted: false,
      } as any);

      await expect(
        service.executeDisputeSettlementPayout({
          disputeId: 9,
          contractId: 10,
          milestoneId: 20,
          freelancerId: 2,
          clientId: 1,
          freelancerAmount: 100,
          clientAmount: 150,
        }),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(stripeService.createRefund).not.toHaveBeenCalled();
      expect(stripeService.createTransfer).not.toHaveBeenCalled();
    });

    it('throws InternalServerErrorException instead of skipping refund when clientAmount > 0 has no deposit intent', async () => {
      repo.findContractEscrowDeposits.mockResolvedValue([]);

      await expect(
        service.executeDisputeSettlementPayout({
          disputeId: 9,
          contractId: 10,
          milestoneId: 20,
          freelancerId: 2,
          clientId: 1,
          freelancerAmount: 0,
          clientAmount: 150,
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws instead of silently skipping payout when client cancels in-progress milestone and freelancer lacks Stripe Connect', async () => {
      repo.findContractById.mockResolvedValue({
        ...mockContract,
        freelancer: {
          ...mockFreelancer,
          stripeAccountId: null,
          stripeOnboardingCompleted: false,
        },
        milestones: [
          {
            id: 20,
            title: 'M1',
            amount: new Prisma.Decimal(250),
            status: MilestoneStatus.IN_PROGRESS,
            paymentStatus: MilestonePaymentStatus.FUNDED,
          },
        ],
      } as any);

      await expect(
        service.settleContractEscrowOnCancel(10, 'client'),
      ).rejects.toThrow(UnprocessableEntityException);
    });
  });
});
