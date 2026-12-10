import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { OptionChainController } from './option-chain.controller.js';
import { OptionChainService } from './option-chain.service.js';
import {
  OptionChainSnapshot,
  OptionChainSnapshotSchema,
} from './schemas/option-chain-snapshot.schema.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: OptionChainSnapshot.name, schema: OptionChainSnapshotSchema },
    ]),
  ],
  controllers: [OptionChainController],
  providers: [OptionChainService],
  exports: [OptionChainService, MongooseModule],
})
export class OptionChainModule {}
