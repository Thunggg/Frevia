import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { AiServiceError } from '../../shared/services/ai-recommendation.service';
import { AdminAiService } from './admin-ai.service';

function buildAdminService() {
  const ai = {
    getQueueOverview: jest.fn().mockResolvedValue({ worker_alive: true }),
    controlQueue: jest.fn().mockResolvedValue({ worker_paused: true }),
    listFeatureFlags: jest.fn().mockResolvedValue({ flags: [] }),
    updateFeatureFlag: jest.fn().mockResolvedValue({
      flag: { feature_key: 'match_explanation', is_enabled: false },
    }),
    clearAiCache: jest
      .fn()
      .mockResolvedValue({ cleared: { explanations: 4, recommendations: 2 } }),
  };
  const indexService = {
    enqueueBulkReindex: jest
      .fn()
      .mockResolvedValue({ enqueued: 10, deduplicated: 0, total: 10 }),
  };

  const service = new AdminAiService(ai as never, indexService as never);
  return { service, ai, indexService };
}

describe('AdminAiService', () => {
  it('blocks non-admin roles', async () => {
    const { service } = buildAdminService();
    await expect(service.listFeatureFlags('Freelancer')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.getQueueOverview('Client')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('toggles kill switch and clears AI cache for Admin', async () => {
    const { service, ai } = buildAdminService();
    const res = await service.updateFeatureFlag(
      'Admin',
      1,
      'match_explanation',
      {
        isEnabled: false,
        reason: 'Ollama timeout',
      },
    );
    expect(res.flag.is_enabled).toBe(false);
    expect(ai.updateFeatureFlag).toHaveBeenCalledWith('match_explanation', {
      isEnabled: false,
      reason: 'Ollama timeout',
      updatedBy: 1,
    });

    const cleared = await service.clearCache('Admin', 'explanations');
    expect(cleared.cleared.explanations).toBe(4);
  });

  it('validates queue actions and triggers bulk reindex', async () => {
    const { service, ai, indexService } = buildAdminService();
    await expect(
      service.controlQueue('Admin', 'drop-db'),
    ).rejects.toBeInstanceOf(BadRequestException);

    await service.controlQueue('Admin', 'pause');
    expect(ai.controlQueue).toHaveBeenCalledWith('pause');

    const reindex = await service.triggerBulkReindex('Admin');
    expect(reindex.enqueued).toBe(10);
    expect(indexService.enqueueBulkReindex).toHaveBeenCalled();
  });

  it('maps AiServiceError to 503 ServiceUnavailableException when AI is offline', async () => {
    const { service, ai } = buildAdminService();
    ai.getQueueOverview.mockRejectedValue(
      new AiServiceError('AI service is unreachable.'),
    );

    await expect(service.getQueueOverview('Admin')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('maps 409 bulk reindex conflict to ConflictException (BR-01)', async () => {
    const { service, indexService } = buildAdminService();
    indexService.enqueueBulkReindex.mockRejectedValue(
      new AiServiceError('BULK_REINDEX_ALREADY_RUNNING', 409),
    );

    await expect(service.triggerBulkReindex('Admin')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
