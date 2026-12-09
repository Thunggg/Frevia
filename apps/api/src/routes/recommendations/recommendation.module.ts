import { Module } from '@nestjs/common';

import { SharedModule } from '../../shared/shared.module';
import { AdminAiController } from './admin-ai.controller';
import { AdminAiService } from './admin-ai.service';
import { EmbeddingOutboxService } from './embedding-outbox.service';
import { RecommendationController } from './recommendation.controller';
import { RecommendationIndexService } from './recommendation-index.service';
import { RecommendationRepository } from './recommendation.repo';
import { RecommendationService } from './recommendation.service';

@Module({
  imports: [SharedModule],
  controllers: [RecommendationController, AdminAiController],
  providers: [
    RecommendationService,
    RecommendationRepository,
    RecommendationIndexService,
    EmbeddingOutboxService,
    AdminAiService,
  ],
  exports: [RecommendationIndexService, EmbeddingOutboxService],
})
export class RecommendationModule {}
