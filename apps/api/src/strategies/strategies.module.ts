import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OptionChainModule } from '../option-chain/option-chain.module.js';
import { StrategiesController } from './strategies.controller.js';
import { StrategiesService } from './strategies.service.js';

@Module({
  imports: [AuthModule, OptionChainModule],
  controllers: [StrategiesController],
  providers: [StrategiesService],
  exports: [StrategiesService],
})
export class StrategiesModule {}
