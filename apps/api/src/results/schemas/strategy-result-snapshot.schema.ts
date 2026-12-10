import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type { LegPosition, OptionType } from '../../pricing/engine/pricing.types.js';

@Schema({ _id: false })
export class LegPricingResultDoc {
  @Prop({ required: true, type: Number })
  legOrder!: number;

  @Prop({ required: true, enum: ['BUY', 'SELL'], type: String })
  position!: LegPosition;

  @Prop({ required: true, enum: ['CE', 'PE'], type: String })
  optionType!: OptionType;

  @Prop({ required: true, type: Number })
  strike!: number;

  @Prop({ required: true, type: Number })
  lots!: number;

  @Prop({ required: true, type: Number })
  lotSize!: number;

  @Prop({ required: true, type: Number })
  ltp!: number;

  @Prop({ required: false, type: Number, default: null })
  impliedVolatility!: number | null;

  @Prop({ required: true, type: Number })
  delta!: number;

  @Prop({ required: true, type: Number })
  gamma!: number;

  @Prop({ required: true, type: Number })
  theta!: number;

  @Prop({ required: true, type: Number })
  vega!: number;

  @Prop({ required: true, type: Number })
  rho!: number;
}

@Schema({ _id: false })
export class GreeksSummaryDoc {
  @Prop({ required: true, type: Number })
  delta!: number;

  @Prop({ required: true, type: Number })
  gamma!: number;

  @Prop({ required: true, type: Number })
  theta!: number;

  @Prop({ required: true, type: Number })
  vega!: number;

  @Prop({ required: true, type: Number })
  rho!: number;
}

@Schema({ _id: false })
export class ProfitLossBoundDoc {
  @Prop({ required: true, enum: ['FINITE', 'UNLIMITED'], type: String })
  type!: 'FINITE' | 'UNLIMITED';

  @Prop({ required: false, type: Number })
  value?: number;
}

@Schema({ _id: false })
export class PayoffCurvePointDoc {
  @Prop({ required: true, type: Number })
  underlyingPrice!: number;

  @Prop({ required: true, type: Number })
  pnl!: number;
}

@Schema({
  collection: 'strategy_result_snapshots',
  timestamps: false,
})
export class StrategyResultSnapshot {
  @Prop({ required: true, index: true, type: String })
  userId!: string;

  @Prop({ required: true, index: true, type: String })
  strategyId!: string;

  @Prop({ required: true, type: String })
  snapshotId!: string;

  @Prop({ required: true, type: String })
  strategyName!: string;

  @Prop({ required: true, type: String })
  symbol!: string;

  @Prop({ required: true, type: String })
  expiry!: string;

  @Prop({ required: true, type: Number })
  spotPrice!: number;

  @Prop({ required: true, type: Number })
  lotSize!: number;

  @Prop({ required: true, type: Number })
  riskFreeRate!: number;

  @Prop({ required: true, type: Number })
  timeToExpiryYears!: number;

  @Prop({ required: true, type: Number })
  netPremiumPerUnit!: number;

  @Prop({ required: true, type: Number })
  netPremiumTotal!: number;

  @Prop({ required: true, type: [LegPricingResultDoc], default: [] })
  legs!: LegPricingResultDoc[];

  @Prop({ required: true, type: GreeksSummaryDoc })
  netGreeks!: GreeksSummaryDoc;

  @Prop({ required: true, type: ProfitLossBoundDoc })
  maxProfit!: ProfitLossBoundDoc;

  @Prop({ required: true, type: ProfitLossBoundDoc })
  maxLoss!: ProfitLossBoundDoc;

  @Prop({ required: true, type: [Number], default: [] })
  breakevens!: number[];

  @Prop({ required: true, type: [PayoffCurvePointDoc], default: [] })
  expiryPayoff!: PayoffCurvePointDoc[];

  @Prop({ required: true, type: [PayoffCurvePointDoc], default: [] })
  theoreticalPnl!: PayoffCurvePointDoc[];

  @Prop({ required: true, type: [Number], default: [] })
  missingIvLegs!: number[];

  @Prop({ required: true, type: Date, default: () => new Date() })
  calculatedAt!: Date;
}

export type StrategyResultSnapshotDocument =
  HydratedDocument<StrategyResultSnapshot>;

export const StrategyResultSnapshotSchema = SchemaFactory.createForClass(
  StrategyResultSnapshot,
);
