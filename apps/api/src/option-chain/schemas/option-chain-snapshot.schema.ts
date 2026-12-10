import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type { OptionType } from '../option-chain.types.js';

@Schema({ _id: false })
export class OptionChainRecord {
  @Prop({ required: true, type: Number })
  strike!: number;

  @Prop({ required: true, enum: ['CE', 'PE'], type: String })
  type!: OptionType;

  @Prop({ required: true, type: Number })
  ltp!: number;

  @Prop({ required: true, type: Number })
  bid!: number;

  @Prop({ required: true, type: Number })
  ask!: number;

  @Prop({ required: true, type: Number })
  oi!: number;
}

export const OptionChainRecordSchema =
  SchemaFactory.createForClass(OptionChainRecord);

@Schema({
  collection: 'option_chain_snapshots',
  timestamps: true,
})
export class OptionChainSnapshot {
  @Prop({ required: true, index: true, type: String })
  userId!: string;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  symbol!: string;

  @Prop({ required: true, type: String })
  expiry!: string;

  @Prop({ required: true, type: Number })
  spotPrice!: number;

  @Prop({ required: true, type: Number })
  lotSize!: number;

  @Prop({ required: true, type: Date })
  snapshotTime!: Date;

  @Prop({ required: true, type: [OptionChainRecordSchema], default: [] })
  records!: OptionChainRecord[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type OptionChainSnapshotDocument =
  HydratedDocument<OptionChainSnapshot>;

export const OptionChainSnapshotSchema =
  SchemaFactory.createForClass(OptionChainSnapshot);
