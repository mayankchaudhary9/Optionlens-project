import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { OptionChainModule } from '../option-chain/option-chain.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { StrategiesModule } from '../strategies/strategies.module.js';
import { ResultsController } from './results.controller.js';
import { ResultsService } from './results.service.js';
import {
  StrategyResultSnapshot,
  StrategyResultSnapshotSchema,
} from './schemas/strategy-result-snapshot.schema.js';

@Module({
  imports: [
    AuthModule,
    OptionChainModule,
    StrategiesModule,
    PricingModule,
    MongooseModule.forFeature([
      {
        name: StrategyResultSnapshot.name,
        schema: StrategyResultSnapshotSchema,
      },
    ]),
  ],
  controllers: [ResultsController],
  providers: [ResultsService],
  exports: [ResultsService],
})
export class ResultsModule {}
