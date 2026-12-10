import { Injectable } from '@nestjs/common';
import { DEFAULT_RISK_FREE_RATE } from './engine/black-scholes.js';
import {
  calculateUnitGreeks,
  scalePositionGreeks,
  sumNetGreeks,
  zeroGreeks,
} from './engine/greeks.js';
import { solveImpliedVolatility } from './engine/implied-volatility.js';
import { calculateStrategyPayoffAndCurves } from './engine/payoff.js';
import type {
  FullStrategyCalculationResult,
  LegPricingAnalysis,
  PricingStrategyLegInput,
} from './engine/pricing.types.js';
import { calculateTimeToExpiry } from './engine/time-to-expiry.js';

export interface AnalyzeStrategyInput {
  spotPrice: number;
  lotSize: number;
  expiry: string;
  snapshotTime: Date | string;
  legs: PricingStrategyLegInput[];
  riskFreeRate?: number;
}

@Injectable()
export class PricingService {
  analyzeStrategy(input: AnalyzeStrategyInput): FullStrategyCalculationResult {
    const riskFreeRate = input.riskFreeRate ?? DEFAULT_RISK_FREE_RATE;
    const { timeToExpiryYears } = calculateTimeToExpiry(
      input.snapshotTime,
      input.expiry,
    );

    const analyzedLegs: LegPricingAnalysis[] = input.legs.map((leg) => {
      const iv = solveImpliedVolatility({
        marketPrice: leg.ltp,
        spot: input.spotPrice,
        strike: leg.strike,
        timeToExpiry: timeToExpiryYears,
        riskFreeRate,
        optionType: leg.optionType,
      });

      const positionGreeks =
        iv !== null
          ? scalePositionGreeks(
              calculateUnitGreeks({
                spot: input.spotPrice,
                strike: leg.strike,
                timeToExpiry: timeToExpiryYears,
                riskFreeRate,
                volatility: iv,
                optionType: leg.optionType,
              }),
              leg.position,
              leg.lots,
              input.lotSize,
            )
          : zeroGreeks();

      return {
        legOrder: leg.legOrder,
        position: leg.position,
        optionType: leg.optionType,
        strike: leg.strike,
        lots: leg.lots,
        lotSize: input.lotSize,
        ltp: leg.ltp,
        impliedVolatility: iv,
        ...positionGreeks,
      };
    });

    const netGreeks = sumNetGreeks(analyzedLegs);
    const payoff = calculateStrategyPayoffAndCurves({
      spot: input.spotPrice,
      timeToExpiry: timeToExpiryYears,
      riskFreeRate,
      lotSize: input.lotSize,
      legs: analyzedLegs,
    });

    return {
      riskFreeRate,
      timeToExpiryYears,
      legs: analyzedLegs,
      netGreeks,
      payoff,
    };
  }
}
