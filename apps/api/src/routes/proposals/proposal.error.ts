import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ManageProposalMessage } from '@shared/types';

export const ProposalFreelancerOnlyException = () =>
  new ForbiddenException([
    { message: ManageProposalMessage.FREELANCER_ONLY, path: '' },
  ]);

export const ProposalClientOnlyException = () =>
  new ForbiddenException([
    { message: ManageProposalMessage.CLIENT_ONLY, path: '' },
  ]);

export const ProposalIdentityNotVerifiedException = () =>
  new ForbiddenException([
    { message: ManageProposalMessage.IDENTITY_VERIFICATION_REQUIRED, path: '' },
  ]);

export const ProposalJobNotFoundException = () =>
  new NotFoundException([
    { message: ManageProposalMessage.JOB_NOT_FOUND, path: 'jobId' },
  ]);

export const ProposalJobUnavailableException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.JOB_UNAVAILABLE, path: 'jobId' },
  ]);

export const ProposalJobExpiredException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.JOB_EXPIRED, path: 'jobId' },
  ]);

export const ProposalJobPositionsFilledException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.JOB_POSITIONS_FILLED, path: 'jobId' },
  ]);

export const CannotProposeOwnJobException = () =>
  new ForbiddenException([
    { message: ManageProposalMessage.CANNOT_PROPOSE_OWN_JOB, path: 'jobId' },
  ]);

export const ActiveProposalExistsException = () =>
  new ConflictException([
    { message: ManageProposalMessage.ACTIVE_PROPOSAL_EXISTS, path: 'jobId' },
  ]);

export const ProposalNotFoundException = () =>
  new NotFoundException([
    { message: ManageProposalMessage.PROPOSAL_NOT_FOUND, path: 'id' },
  ]);

export const ProposalForbiddenException = () =>
  new ForbiddenException([
    { message: ManageProposalMessage.FORBIDDEN, path: 'id' },
  ]);

export const ProposalNotDraftException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.PROPOSAL_NOT_DRAFT, path: 'id' },
  ]);

export const ProposalNotSubmittedException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.PROPOSAL_NOT_SUBMITTED, path: 'id' },
  ]);

export const ProposalExpiredException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.PROPOSAL_EXPIRED, path: 'id' },
  ]);

export const ProposalIncompleteException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.PROPOSAL_INCOMPLETE, path: '' },
  ]);

export const FailedToCreateProposalException = () =>
  new InternalServerErrorException([
    { message: ManageProposalMessage.FAILED_TO_CREATE, path: '' },
  ]);

export const FailedToUpdateProposalException = () =>
  new InternalServerErrorException([
    { message: ManageProposalMessage.FAILED_TO_UPDATE, path: '' },
  ]);

export const FailedToLoadProposalException = () =>
  new InternalServerErrorException([
    { message: ManageProposalMessage.FAILED_TO_LOAD, path: '' },
  ]);

export const FreelancerBannedException = () =>
  new ForbiddenException([
    { message: ManageProposalMessage.FREELANCER_BANNED, path: '' },
  ]);

export const MaxProposalSubmissionsExceededException = () =>
  new BadRequestException([
    { message: ManageProposalMessage.MAX_SUBMISSIONS_EXCEEDED, path: 'jobId' },
  ]);

export const BidAmountTooLowException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.BID_AMOUNT_TOO_LOW, path: 'bidAmount' },
  ]);

export const BidAmountTooLargeException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.BID_AMOUNT_TOO_LARGE, path: 'bidAmount' },
  ]);

export const ExtremeBidAmountException = () =>
  new UnprocessableEntityException([
    { message: ManageProposalMessage.EXTREME_BID_AMOUNT, path: 'bidAmount' },
  ]);

export const ProposalDeliveryDaysTooLargeException = () =>
  new UnprocessableEntityException([
    {
      message: ManageProposalMessage.DELIVERY_DAYS_TOO_LARGE,
      path: 'deliveryDays',
    },
  ]);

export const ProposalDeliveryExceedsDeadlineException = () =>
  new UnprocessableEntityException([
    {
      message: ManageProposalMessage.DELIVERY_EXCEEDS_DEADLINE,
      path: 'deliveryDays',
    },
  ]);
