import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { AiServiceError } from '../../shared/services/ai-recommendation.service';
import { AdminAiService } from './admin-ai.service';

function buildAdminService() {
  const ai = {
    listFeatureFlags: jest.fn().mockResolvedValue({ flags: [] }),
    updateFeatureFlag: jest.fn().mockResolvedValue({
      flag: { feature_key: 'match_explanation', is_enabled: false },
    }),
  };

  const service = new AdminAiService(ai as never);
  return { service, ai };
}

describe('AdminAiService', () => {
  it('blocks non-admin roles', async () => {
    const { service } = buildAdminService();
    await expect(service.listFeatureFlags('Freelancer')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.updateFeatureFlag('Client', 2, 'match_explanation', {
        isEnabled: false,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('toggles kill switch for Admin', async () => {
    const { service, ai } = buildAdminService();
    const res = await service.updateFeatureFlag('Admin', 1, 'match_explanation', {
      isEnabled: false,
      reason: 'Ollama timeout',
    });
    expect(res.flag.is_enabled).toBe(false);
    expect(ai.updateFeatureFlag).toHaveBeenCalledWith('match_explanation', {
      isEnabled: false,
      reason: 'Ollama timeout',
      updatedBy: 1,
    });
  });

  it('maps AiServiceError to 503 ServiceUnavailableException when AI is offline', async () => {
    const { service, ai } = buildAdminService();
    ai.listFeatureFlags.mockRejectedValue(
      new AiServiceError('AI service is unreachable.'),
    );

    await expect(service.listFeatureFlags('Admin')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
