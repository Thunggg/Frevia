import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AiRecommendItem } from '../../shared/services/ai-recommendation.service';
import type { FreelancerDocument, JobDocument } from './recommendation.repo';
import { RecommendationService } from './recommendation.service';

const freelancer: FreelancerDocument = {
  profileId: 11,
  userId: 2,
  displayName: 'Alice',
  avatarUrl: null,
  title: 'Backend Developer',
  bio: 'Builds APIs',
  cvUrl: null,
  skills: [{ name: 'TypeScript', proficiencyLevel: 8 }],
  experiences: [
    {
      title: 'Backend Developer',
      company: 'Acme',
      startDate: '2020-01',
      endDate: null,
      isCurrent: true,
      description: null,
    },
  ],
  educations: [],
  legacyExperience: [],
};

const job: JobDocument = {
  id: 5,
  clientId: 1,
  slug: 'backend-job',
  title: 'Backend Engineer',
  description: 'Build APIs',
  budgetMin: 100,
  budgetMax: 200,
  budgetType: 'FIXED_PRICE',
  status: 'OPEN',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  skills: ['TypeScript'],
};

function item(id: string, score: number): AiRecommendItem {
  return {
    id,
    score,
    components: {
      semantic: 0.7,
      skills: 0.8,
      experience: 0.6,
      budget: 0.5,
      preferences: 0,
      keyword: null,
    },
    section_components: {},
  };
}

function buildService() {
  const repository = {
    findFreelancerByUserId: jest.fn(),
    findJobById: jest.fn(),
    listOpenJobs: jest.fn(),
    listFreelancers: jest.fn(),
    saveRecommendations: jest.fn(),
    findRecommendationById: jest.fn(),
    findLatestRecommendations: jest.fn(),
    createFeedback: jest.fn(),
    findFreelancerByProfileId: jest.fn(),
  };
  const ai = {
    embed: jest.fn().mockResolvedValue({
      model: 'bge-m3',
      vectors: [
        [1, 0],
        [0, 1],
      ],
    }),
    recommend: jest.fn(),
    explain: jest.fn(),
    cosine: jest.fn().mockReturnValue(0.7),
  };
  const service = new RecommendationService(repository as never, ai as never);
  return { service, repository, ai };
}

describe('RecommendationService', () => {
  it('rejects non-freelancers on the jobs endpoint', async () => {
    const { service } = buildService();

    await expect(
      service.getRecommendedJobs(1, 'Client', { limit: 10 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a freelancer profile before recommending jobs', async () => {
    const { service, repository } = buildService();
    repository.findFreelancerByUserId.mockResolvedValue(null);

    await expect(
      service.getRecommendedJobs(2, 'Freelancer', { limit: 10 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('ranks open jobs and persists the returned recommendations', async () => {
    const { service, repository, ai } = buildService();
    repository.findFreelancerByUserId.mockResolvedValue(freelancer);
    repository.listOpenJobs.mockResolvedValue([job]);
    repository.saveRecommendations.mockResolvedValue([
      { id: 99, targetDocumentId: 5 },
    ]);
    ai.recommend.mockResolvedValue([item('jd_5', 0.85)]);

    const result = await service.getRecommendedJobs(2, 'Freelancer', {
      limit: 10,
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].recommendationId).toBe(99);
    expect(result.data[0].job.id).toBe(5);

    expect(repository.saveRecommendations).toHaveBeenCalledWith([
      expect.objectContaining({
        requesterId: 2,
        sourceType: 'CV',
        sourceDocumentId: 11,
        targetType: 'JOB',
        targetDocumentId: 5,
        embeddingModel: 'bge-m3',
      }),
    ]);

    expect(ai.recommend).toHaveBeenCalledWith(
      expect.objectContaining({ direction: 'cv2jd', topK: 10 }),
    );
  });

  it('only lets a client request candidates for a job they own', async () => {
    const { service, repository } = buildService();
    repository.findJobById.mockResolvedValue({ ...job, clientId: 1 });

    await expect(
      service.getRecommendedFreelancers(2, 'Client', { jobId: 5, limit: 10 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('ranks freelancers for an owned job and maps profile ids', async () => {
    const { service, repository, ai } = buildService();
    repository.findJobById.mockResolvedValue(job);
    repository.listFreelancers.mockResolvedValue([freelancer]);
    repository.saveRecommendations.mockResolvedValue([
      { id: 100, targetDocumentId: 11 },
    ]);
    ai.recommend.mockResolvedValue([item('cv_11', 0.9)]);

    const result = await service.getRecommendedFreelancers(1, 'Client', {
      jobId: 5,
      limit: 10,
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].recommendationId).toBe(100);
    expect(result.data[0].profileId).toBe(11);
    expect(result.data[0].skills).toEqual([
      { name: 'TypeScript', proficiencyLevel: 8 },
    ]);

    expect(repository.saveRecommendations).toHaveBeenCalledWith([
      expect.objectContaining({
        requesterId: 1,
        sourceType: 'JOB',
        sourceDocumentId: 5,
        targetType: 'CV',
        targetDocumentId: 11,
      }),
    ]);
  });

  it('falls back to cached job recommendations when AI service is unreachable', async () => {
    const { service, repository, ai } = buildService();
    const job2: JobDocument = {
      ...job,
      id: 8,
      slug: 'frontend-job',
      title: 'Frontend',
    };
    repository.findFreelancerByUserId.mockResolvedValue(freelancer);
    repository.listOpenJobs.mockResolvedValue([job, job2]);
    ai.embed.mockRejectedValue(new Error('AI service is unreachable.'));
    repository.findLatestRecommendations.mockResolvedValue([
      {
        id: 201,
        targetDocumentId: 8,
        semanticScore: 0.88,
        skillScore: 1,
        experienceScore: 1,
        budgetScore: 1,
        preferenceScore: 1,
        finalScore: 0.93,
      },
    ]);

    const result = await service.getRecommendedJobs(2, 'Freelancer', {
      limit: 10,
    });

    expect(result.data).toHaveLength(2);
    // Cached high-scoring job (id 8) should be sorted first with its saved score
    expect(result.data[0].job.id).toBe(8);
    expect(result.data[0].recommendationId).toBe(201);
    expect(result.data[0].score).toBe(0.93);
    expect(result.data[0].components.skills).toBe(1);
    // Uncached job (id 5) falls back to 0
    expect(result.data[1].job.id).toBe(5);
    expect(result.data[1].recommendationId).toBeNull();
    expect(result.data[1].score).toBe(0);
  });

  it('falls back to cached freelancer recommendations when AI service is unreachable', async () => {
    const { service, repository, ai } = buildService();
    const freelancer2: FreelancerDocument = {
      ...freelancer,
      profileId: 12,
      userId: 3,
    };
    repository.findJobById.mockResolvedValue(job);
    repository.listFreelancers.mockResolvedValue([freelancer, freelancer2]);
    ai.embed.mockRejectedValue(new Error('AI service is unreachable.'));
    repository.findLatestRecommendations.mockResolvedValue([
      {
        id: 305,
        targetDocumentId: 12,
        semanticScore: 0.75,
        skillScore: 0.8,
        experienceScore: 1,
        budgetScore: 1,
        preferenceScore: 1,
        finalScore: 0.82,
      },
    ]);

    const result = await service.getRecommendedFreelancers(1, 'Client', {
      jobId: 5,
      limit: 10,
    });

    expect(result.data).toHaveLength(2);
    expect(result.data[0].profileId).toBe(12);
    expect(result.data[0].recommendationId).toBe(305);
    expect(result.data[0].score).toBe(0.82);
    expect(result.data[1].profileId).toBe(11);
    expect(result.data[1].recommendationId).toBeNull();
    expect(result.data[1].score).toBe(0);
  });

  it('enforces per-user rate limit (10 req/min) on getExplanation', async () => {
    const { service, repository, ai } = buildService();
    (repository as Record<string, jest.Mock>).findRecommendationById = jest
      .fn()
      .mockResolvedValue({
        id: 77,
        requesterId: 2,
        sourceType: 'CV',
        sourceDocumentId: 11,
        targetType: 'JOB',
        targetDocumentId: 5,
        semanticScore: 0.8,
        skillScore: 0.9,
        experienceScore: 0.8,
        budgetScore: 0.8,
        preferenceScore: 0.8,
        finalScore: 0.82,
      });
    repository.findJobById.mockResolvedValue(job);
    (repository as Record<string, jest.Mock>).findFreelancerByProfileId = jest
      .fn()
      .mockResolvedValue(freelancer);
    (ai as Record<string, jest.Mock>).explain = jest.fn().mockResolvedValue({
      ready: true,
      summary: 'Good fit.',
      actionableTip: 'Highlight NestJS.',
      matchedSkills: ['NestJS'],
      missingSkills: [],
      claims: [],
      fallbackReason: null,
      model: 'qwen3:4b',
      durationMs: 120,
      cacheHit: false,
    });

    for (let i = 0; i < 10; i++) {
      const res = await service.getExplanation(2, 77);
      expect(res.ready).toBe(true);
    }

    await expect(service.getExplanation(2, 77)).rejects.toMatchObject({
      status: 429,
    });
  });

  it('clears stale cached recommendations when a fresh run returns zero eligible matches', async () => {
    const { service, repository, ai } = buildService();
    (repository as Record<string, jest.Mock>).clearCachedRecommendations = jest
      .fn()
      .mockResolvedValue(undefined);
    repository.findFreelancerByUserId.mockResolvedValue(freelancer);
    repository.listOpenJobs.mockResolvedValue([job]);
    ai.recommend.mockResolvedValue([item('jd_5', 0.1)]); // below 0.25 floor

    const result = await service.getRecommendedJobs(2, 'Freelancer', {
      limit: 5,
      fresh: true,
    });

    expect(result.data).toEqual([]);
    expect(
      (repository as Record<string, jest.Mock>).clearCachedRecommendations,
    ).toHaveBeenCalledWith({
      requesterId: 2,
      sourceType: 'CV',
      sourceDocumentId: 11,
      targetType: 'JOB',
    });
  });

  it('matches skill aliases consistently in local fallback explanation when AI is offline', async () => {
    const { service, repository, ai } = buildService();
    repository.findRecommendationById.mockResolvedValue({
      id: 88,
      requesterId: 2,
      sourceType: 'CV',
      sourceDocumentId: 11,
      targetType: 'JOB',
      targetDocumentId: 5,
      semanticScore: 0.8,
      skillScore: 0.9,
      experienceScore: 0.8,
      budgetScore: 0.8,
      preferenceScore: 0.8,
      finalScore: 0.85,
    });
    repository.findJobById.mockResolvedValue({
      ...job,
      skills: ['React', 'Node.js', 'JavaScript'],
    });
    repository.findFreelancerByProfileId.mockResolvedValue({
      ...freelancer,
      skills: [{ name: 'Java', proficiencyLevel: 7 }],
      portfolioItems: [
        {
          title: 'Web App',
          description: null,
          technologies: ['ReactJS', 'NodeJS'],
        },
      ],
    });
    ai.explain.mockRejectedValue(new Error('offline'));

    const res = await service.getExplanation(2, 88);

    expect(res.ready).toBe(false);
    expect(res.matchedSkills).toEqual(['React', 'Node.js']);
    // Java must NOT falsely match JavaScript
    expect(res.missingSkills).toEqual(['JavaScript']);
  });
});
