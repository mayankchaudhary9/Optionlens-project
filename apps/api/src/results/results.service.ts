import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { OptionChainService } from '../option-chain/option-chain.service.js';
import type {
  GreeksResult,
  LegPricingAnalysis,
  PayoffCurvePoint,
  ProfitLossBound,
} from '../pricing/engine/pricing.types.js';
import { PricingService } from '../pricing/pricing.service.js';
import { StrategiesService } from '../strategies/strategies.service.js';
import {
  StrategyResultSnapshot,
  type StrategyResultSnapshotDocument,
} from './schemas/strategy-result-snapshot.schema.js';

export interface StrategyResultDto {
  id: string;
  strategyId: string;
  snapshotId: string;
  strategyName: string;
  symbol: string;
  expiry: string;
  spotPrice: number;
  lotSize: number;
  riskFreeRate: number;
  timeToExpiryYears: number;
  netPremiumPerUnit: number;
  netPremiumTotal: number;
  legs: LegPricingAnalysis[];
  netGreeks: GreeksResult;
  maxProfit: ProfitLossBound;
  maxLoss: ProfitLossBound;
  breakevens: number[];
  expiryPayoff: PayoffCurvePoint[];
  theoreticalPnl: PayoffCurvePoint[];
  missingIvLegs: number[];
  calculatedAt: string;
}

@Injectable()
export class ResultsService {
  constructor(
    @InjectModel(StrategyResultSnapshot.name)
    private readonly resultModel: Model<StrategyResultSnapshotDocument>,
    private readonly strategiesService: StrategiesService,
    private readonly optionChainService: OptionChainService,
    private readonly pricingService: PricingService,
  ) {}

  async calculateAndSave(
    strategyId: string,
    userId: string,
  ): Promise<StrategyResultDto> {
    const strategy = await this.strategiesService.findOneForUser(
      strategyId,
      userId,
    );
    const snapshot = await this.optionChainService.findOneForUser(
      strategy.snapshotId,
      userId,
    );

    let analysis;
    try {
      analysis = this.pricingService.analyzeStrategy({
        spotPrice: snapshot.spotPrice,
        lotSize: snapshot.lotSize,
        expiry: snapshot.expiry,
        snapshotTime: snapshot.snapshotTime,
        legs: strategy.legs.map((leg) => ({
          legOrder: leg.legOrder,
          position: leg.position,
          optionType: leg.optionType,
          strike: leg.strike,
          lots: leg.lots,
          ltp: leg.ltp,
        })),
      });
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error
          ? error.message
          : 'Unable to calculate option pricing for this strategy',
      );
    }

    const saved = await this.resultModel.create({
      userId,
      strategyId: strategy.id,
      snapshotId: snapshot.id,
      strategyName: strategy.name,
      symbol: snapshot.symbol,
      expiry: snapshot.expiry,
      spotPrice: snapshot.spotPrice,
      lotSize: snapshot.lotSize,
      riskFreeRate: analysis.riskFreeRate,
      timeToExpiryYears: analysis.timeToExpiryYears,
      netPremiumPerUnit: analysis.payoff.netPremiumPerUnit,
      netPremiumTotal: analysis.payoff.netPremiumTotal,
      legs: analysis.legs,
      netGreeks: analysis.netGreeks,
      maxProfit: analysis.payoff.maxProfit,
      maxLoss: analysis.payoff.maxLoss,
      breakevens: analysis.payoff.breakevens,
      expiryPayoff: analysis.payoff.expiryPayoff,
      theoreticalPnl: analysis.payoff.theoreticalPnl,
      missingIvLegs: analysis.payoff.missingIvLegs,
      calculatedAt: new Date(),
    });

    return this.toDto(saved);
  }

  async getLatestResults(
    strategyId: string,
    userId: string,
  ): Promise<StrategyResultDto> {
    await this.strategiesService.findOneForUser(strategyId, userId);

    const latest = await this.resultModel
      .findOne({ strategyId, userId })
      .sort({ calculatedAt: -1 })
      .exec();

    if (!latest) {
      throw new NotFoundException(
        'No calculation results found for this strategy yet',
      );
    }

    return this.toDto(latest);
  }

  private toDto(doc: StrategyResultSnapshotDocument): StrategyResultDto {
    const formatBound = (bound: {
      type: 'FINITE' | 'UNLIMITED';
      value?: number;
    }): ProfitLossBound =>
      bound.type === 'UNLIMITED'
        ? { type: 'UNLIMITED' }
        : { type: 'FINITE', value: bound.value ?? 0 };

    return {
      id: doc._id.toString(),
      strategyId: doc.strategyId,
      snapshotId: doc.snapshotId,
      strategyName: doc.strategyName,
      symbol: doc.symbol,
      expiry: doc.expiry,
      spotPrice: doc.spotPrice,
      lotSize: doc.lotSize,
      riskFreeRate: doc.riskFreeRate,
      timeToExpiryYears: doc.timeToExpiryYears,
      netPremiumPerUnit: doc.netPremiumPerUnit,
      netPremiumTotal: doc.netPremiumTotal,
      legs: doc.legs.map((leg) => ({
        legOrder: leg.legOrder,
        position: leg.position,
        optionType: leg.optionType,
        strike: leg.strike,
        lots: leg.lots,
        lotSize: leg.lotSize,
        ltp: leg.ltp,
        impliedVolatility: leg.impliedVolatility ?? null,
        delta: leg.delta,
        gamma: leg.gamma,
        theta: leg.theta,
        vega: leg.vega,
        rho: leg.rho,
      })),
      netGreeks: {
        delta: doc.netGreeks.delta,
        gamma: doc.netGreeks.gamma,
        theta: doc.netGreeks.theta,
        vega: doc.netGreeks.vega,
        rho: doc.netGreeks.rho,
      },
      maxProfit: formatBound(doc.maxProfit),
      maxLoss: formatBound(doc.maxLoss),
      breakevens: [...doc.breakevens],
      expiryPayoff: doc.expiryPayoff.map((point) => ({
        underlyingPrice: point.underlyingPrice,
        pnl: point.pnl,
      })),
      theoreticalPnl: doc.theoreticalPnl.map((point) => ({
        underlyingPrice: point.underlyingPrice,
        pnl: point.pnl,
      })),
      missingIvLegs: [...doc.missingIvLegs],
      calculatedAt: doc.calculatedAt.toISOString(),
    };
  }
}
