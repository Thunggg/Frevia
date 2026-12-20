import { ProfileRevisionType, RevisionStatus } from '@prisma/client';
import { PrismaService } from '../../shared/services/prisma.service';
import { ProfileRevisionRepository } from './profile-revision.repo';

describe('Expert profile approval', () => {
  function setup() {
    const transaction = {
      profileRevision: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ profileId: 7, userId: 9 }),
        findUnique: jest.fn().mockResolvedValue({ id: 11 }),
      },
      profile: {
        update: jest.fn(),
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ displayName: 'Expert', expertProfile: {} }),
      },
      expert: { upsert: jest.fn() },
      notification: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
      ),
    };
    return {
      transaction,
      repository: new ProfileRevisionRepository(
        prisma as unknown as PrismaService,
      ),
    };
  }

  it('activates both new and existing expert records when approval is committed', async () => {
    const { transaction, repository } = setup();
    await repository.review(
      11,
      1,
      RevisionStatus.APPROVED,
      null,
      { displayName: 'Expert', title: 'Arbitrator' },
      ProfileRevisionType.EXPERT,
    );
    expect(transaction.expert.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profileId: 7 },
        create: expect.objectContaining({ isActive: true }),
        update: expect.objectContaining({ isActive: true }),
      }),
    );
  });

  it('does not activate a rejected expert', async () => {
    const { transaction, repository } = setup();
    await repository.review(
      11,
      1,
      RevisionStatus.REJECTED,
      'Missing experience',
      { displayName: 'Expert', title: 'Arbitrator' },
      ProfileRevisionType.EXPERT,
    );
    expect(transaction.expert.upsert).not.toHaveBeenCalled();
  });
});

describe('Freelancer CV import revision preservation and deduplication', () => {
  it('preserves pending cvImport when manual profile edit updates a PENDING revision', async () => {
    const existingCvImport = {
      analysisId: 42,
      freelancerProfileId: 9,
      skills: [{ skillId: 1, skillName: 'React', proficiencyLevel: 8 }],
      experience: [],
      education: [],
      projects: [{ name: 'Frevia', technologies: ['Next.js'], description: null }],
    };
    const transaction = {
      profileRevision: {
        findFirst: jest.fn().mockResolvedValue({
          id: 55,
          proposedData: {
            displayName: 'Old',
            title: 'Dev',
            skills: ['React (8/10)'],
            projects: ['Frevia (Next.js)'],
            cvImport: existingCvImport,
          },
        }),
        update: jest.fn().mockResolvedValue({ id: 55 }),
      },
    };
    const prisma = {
      $transaction: jest.fn((cb: (tx: typeof transaction) => unknown) =>
        cb(transaction),
      ),
    };
    const repo = new ProfileRevisionRepository(
      prisma as unknown as PrismaService,
    );

    await repo.submit(
      10,
      5,
      ProfileRevisionType.FREELANCER,
      { displayName: 'Old', title: 'Dev' },
      { displayName: 'New Name', title: 'Senior Dev' },
      15,
    );

    expect(transaction.profileRevision.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 55 },
        data: expect.objectContaining({
          proposedData: expect.objectContaining({
            displayName: 'New Name',
            title: 'Senior Dev',
            skills: ['React (8/10)'],
            projects: ['Frevia (Next.js)'],
            cvImport: existingCvImport,
          }),
        }),
      }),
    );
  });

  it('skips duplicate experience, education, and portfolio items when approving cvImport', async () => {
    const transaction = {
      profileRevision: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ profileId: 5, userId: 10 }),
        findUnique: jest.fn().mockResolvedValue({ id: 70 }),
      },
      profile: {
        update: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          displayName: 'Dev',
          bio: 'Bio',
          freelancerProfile: {
            title: 'Engineer',
            education: [],
            certifications: [],
            _count: { skills: 1, portfolioItems: 1 },
          },
        }),
      },
      freelancerProfile: {
        upsert: jest.fn().mockResolvedValue({ id: 9 }),
      },
      freelancerSkill: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      freelancerExperience: {
        findMany: jest.fn().mockResolvedValue([
          {
            title: 'Backend Dev',
            company: 'Acme',
            startDate: '2022-01',
            endDate: null,
            isCurrent: true,
          },
        ]),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      freelancerEducation: {
        findMany: jest.fn().mockResolvedValue([
          {
            degree: 'BSc CS',
            school: 'HCMUT',
            startYear: 2018,
            endYear: 2022,
          },
        ]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      portfolioItem: {
        findMany: jest.fn().mockResolvedValue([{ title: 'Frevia Marketplace' }]),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      notification: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((cb: (tx: typeof transaction) => unknown) =>
        cb(transaction),
      ),
    };
    const repo = new ProfileRevisionRepository(
      prisma as unknown as PrismaService,
    );

    await repo.review(
      70,
      1,
      RevisionStatus.APPROVED,
      null,
      {
        displayName: 'Dev',
        title: 'Engineer',
        cvImport: {
          analysisId: 8,
          freelancerProfileId: 9,
          skills: [{ skillId: 1, proficiencyLevel: 8 }],
          experience: [
            {
              title: 'Backend Dev',
              company: 'Acme',
              startDate: '2022-01',
              endDate: null,
              isCurrent: true,
              description: 'Dup',
            },
            {
              title: 'Intern',
              company: 'Beta',
              startDate: '2021-01',
              endDate: '2021-12',
              isCurrent: false,
              description: 'New',
            },
          ],
          education: [
            {
              degree: 'bsc cs',
              school: 'hcmut',
              startYear: 2018,
              endYear: 2022,
              description: null,
            },
          ],
          projects: [
            {
              name: 'frevia marketplace',
              technologies: ['NestJS'],
              description: 'Dup',
            },
            {
              name: 'AI Matcher',
              technologies: ['Python'],
              description: 'New',
            },
          ],
        },
      },
      ProfileRevisionType.FREELANCER,
    );

    expect(transaction.freelancerExperience.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ title: 'Intern', company: 'Beta' }),
      ],
    });
    expect(transaction.freelancerEducation.createMany).not.toHaveBeenCalled();
    expect(transaction.portfolioItem.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ title: 'AI Matcher' }),
      ],
    });
  });
});
