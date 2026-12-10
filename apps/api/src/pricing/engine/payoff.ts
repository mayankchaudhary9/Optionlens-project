import { blackScholesPrice } from './black-scholes.js';
import type {
  LegPricingAnalysis,
  PayoffCurvePoint,
  PricingStrategyLegInput,
  ProfitLossBound,
  StrategyPayoffAnalysis,
} from './pricing.types.js';

const EPSILON = 1e-7;
const SLOPE_PROBE_STEP = 100;

function roundTo(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Intrinsic value of a European option at expiry for a given underlying price.
 */
export function optionExpiryIntrinsic(
  underlyingPrice: number,
  strike: number,
  optionType: 'CE' | 'PE',
): number {
  if (optionType === 'CE') {
    return Math.max(0, underlyingPrice - strike);
  }
  return Math.max(0, strike - underlyingPrice);
}

/**
 * Net expiry P&L of a single strategy leg (accounting for BUY/SELL, premium, lots, and lotSize).
 */
export function calculateLegExpiryPnl(
  underlyingPrice: number,
  leg: PricingStrategyLegInput,
  lotSize: number,
): number {
  const intrinsic = optionExpiryIntrinsic(
    underlyingPrice,
    leg.strike,
    leg.optionType,
  );
  const perUnitPnl =
    leg.position === 'BUY' ? intrinsic - leg.ltp : leg.ltp - intrinsic;
  return perUnitPnl * leg.lots * lotSize;
}

/**
 * Net expiry P&L across all strategy legs at a given underlying price.
 */
export function calculateStrategyExpiryPnl(
  underlyingPrice: number,
  legs: PricingStrategyLegInput[],
  lotSize: number,
): number {
  let total = 0;
  for (const leg of legs) {
    total += calculateLegExpiryPnl(underlyingPrice, leg, lotSize);
  }
  return total;
}

/**
 * Net premium cashflow at entry: positive = net credit received, negative = net debit paid.
 */
export function calculateNetPremium(
  legs: PricingStrategyLegInput[],
  lotSize: number,
): { netPremiumPerUnit: number; netPremiumTotal: number } {
  let netPremiumPerUnit = 0;
  for (const leg of legs) {
    const sign = leg.position === 'SELL' ? 1 : -1;
    netPremiumPerUnit += sign * leg.ltp * leg.lots;
  }

  return {
    netPremiumPerUnit: roundTo(netPremiumPerUnit, 4),
    netPremiumTotal: roundTo(netPremiumPerUnit * lotSize, 2),
  };
}

function getSortedUniqueStrikes(legs: PricingStrategyLegInput[]): number[] {
  return Array.from(new Set(legs.map((leg) => leg.strike))).sort(
    (a, b) => a - b,
  );
}

/**
 * Computes exact breakeven underlying prices using the piecewise-linear
 * structure of European option payoffs at expiry.
 */
export function calculateExactBreakevens(
  legs: PricingStrategyLegInput[],
  lotSize: number,
): number[] {
  if (legs.length === 0) {
    return [];
  }

  const strikes = getSortedUniqueStrikes(legs);
  const breakpoints = strikes[0] > 0 ? [0, ...strikes] : [...strikes];
  const rawBreakevens: number[] = [];

  for (let i = 0; i < breakpoints.length - 1; i++) {
    const a = breakpoints[i];
    const b = breakpoints[i + 1];
    const pa = calculateStrategyExpiryPnl(a, legs, lotSize);
    const pb = calculateStrategyExpiryPnl(b, legs, lotSize);

    if (Math.abs(pa) <= EPSILON && Math.abs(pb) > EPSILON) {
      rawBreakevens.push(a);
      continue;
    }

    if ((pa > EPSILON && pb < -EPSILON) || (pa < -EPSILON && pb > EPSILON)) {
      const root = a - (pa * (b - a)) / (pb - pa);
      rawBreakevens.push(root);
    }
  }

  const lastStrike = breakpoints[breakpoints.length - 1];
  const pLast = calculateStrategyExpiryPnl(lastStrike, legs, lotSize);
  if (Math.abs(pLast) <= EPSILON) {
    rawBreakevens.push(lastStrike);
  }

  const rightSlope =
    (calculateStrategyExpiryPnl(lastStrike + SLOPE_PROBE_STEP, legs, lotSize) -
      pLast) /
    SLOPE_PROBE_STEP;

  if (Math.abs(rightSlope) > EPSILON) {
    const rightRoot = lastStrike - pLast / rightSlope;
    if (rightRoot > lastStrike + EPSILON) {
      rawBreakevens.push(rightRoot);
    }
  }

  const sorted = rawBreakevens
    .filter((value) => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);

  const deduped: number[] = [];
  for (const value of sorted) {
    if (
      deduped.length === 0 ||
      Math.abs(value - deduped[deduped.length - 1]) > 1e-3
    ) {
      deduped.push(roundTo(value, 2));
    }
  }

  return deduped;
}

/**
 * Computes exact maximum profit and maximum loss (including UNLIMITED bounds
 * when the payoff slope as S -> +infinity is non-zero).
 */
export function calculateMaxProfitAndLoss(
  legs: PricingStrategyLegInput[],
  lotSize: number,
): { maxProfit: ProfitLossBound; maxLoss: ProfitLossBound } {
  const strikes = getSortedUniqueStrikes(legs);
  const vertices = strikes[0] > 0 ? [0, ...strikes] : [...strikes];

  let minPnl = Number.POSITIVE_INFINITY;
  let maxPnl = Number.NEGATIVE_INFINITY;

  for (const vertex of vertices) {
    const pnl = calculateStrategyExpiryPnl(vertex, legs, lotSize);
    if (pnl < minPnl) minPnl = pnl;
    if (pnl > maxPnl) maxPnl = pnl;
  }

  const lastStrike = vertices[vertices.length - 1];
  const pLast = calculateStrategyExpiryPnl(lastStrike, legs, lotSize);
  const rightSlope =
    (calculateStrategyExpiryPnl(lastStrike + SLOPE_PROBE_STEP, legs, lotSize) -
      pLast) /
    SLOPE_PROBE_STEP;

  const maxProfit: ProfitLossBound =
    rightSlope > EPSILON
      ? { type: 'UNLIMITED' }
      : { type: 'FINITE', value: roundTo(maxPnl, 2) };

  const maxLoss: ProfitLossBound =
    rightSlope < -EPSILON
      ? { type: 'UNLIMITED' }
      : { type: 'FINITE', value: roundTo(minPnl, 2) };

  return { maxProfit, maxLoss };
}

/**
 * Generates an underlying price grid spanning spot, strikes, and breakevens.
 */
export function buildUnderlyingPriceGrid(
  spot: number,
  legs: PricingStrategyLegInput[],
  breakevens: number[],
  steps = 80,
): number[] {
  const strikes = legs.map((leg) => leg.strike);
  const anchors = [spot, ...strikes, ...breakevens].filter((v) => v > 0);
  const minAnchor = Math.min(...anchors);
  const maxAnchor = Math.max(...anchors);

  const span = Math.max(maxAnchor - minAnchor, spot * 0.16, 100);
  const minPrice = Math.max(0.01, roundTo(minAnchor - span * 0.35, 2));
  const maxPrice = roundTo(maxAnchor + span * 0.35, 2);

  const points = new Set<number>();
  for (let i = 0; i <= steps; i++) {
    const price = minPrice + ((maxPrice - minPrice) * i) / steps;
    points.add(roundTo(price, 2));
  }

  for (const anchor of anchors) {
    if (anchor >= minPrice && anchor <= maxPrice) {
      points.add(roundTo(anchor, 2));
    }
  }

  return Array.from(points).sort((a, b) => a - b);
}

/**
 * Computes expiry payoff curve and today's Black-Scholes theoretical P&L curve.
 */
export function calculateStrategyPayoffAndCurves(params: {
  spot: number;
  timeToExpiry: number;
  riskFreeRate: number;
  lotSize: number;
  legs: LegPricingAnalysis[];
}): StrategyPayoffAnalysis {
  const { spot, timeToExpiry, riskFreeRate, lotSize, legs } = params;

  const { netPremiumPerUnit, netPremiumTotal } = calculateNetPremium(
    legs,
    lotSize,
  );
  const breakevens = calculateExactBreakevens(legs, lotSize);
  const { maxProfit, maxLoss } = calculateMaxProfitAndLoss(legs, lotSize);
  const priceGrid = buildUnderlyingPriceGrid(spot, legs, breakevens);

  const missingIvLegs = legs
    .filter((leg) => leg.impliedVolatility === null)
    .map((leg) => leg.legOrder);

  const expiryPayoff: PayoffCurvePoint[] = [];
  const theoreticalPnl: PayoffCurvePoint[] = [];

  for (const underlyingPrice of priceGrid) {
    expiryPayoff.push({
      underlyingPrice,
      pnl: roundTo(calculateStrategyExpiryPnl(underlyingPrice, legs, lotSize), 2),
    });

    let theoNetPnl = 0;
    for (const leg of legs) {
      const sign = leg.position === 'BUY' ? 1 : -1;
      const theoOptionValue =
        leg.impliedVolatility !== null
          ? blackScholesPrice({
              spot: underlyingPrice,
              strike: leg.strike,
              timeToExpiry,
              riskFreeRate,
              volatility: leg.impliedVolatility,
              optionType: leg.optionType,
            })
          : optionExpiryIntrinsic(underlyingPrice, leg.strike, leg.optionType);

      theoNetPnl += sign * leg.lots * lotSize * (theoOptionValue - leg.ltp);
    }

    theoreticalPnl.push({
      underlyingPrice,
      pnl: roundTo(theoNetPnl, 2),
    });
  }

  return {
    netPremiumPerUnit,
    netPremiumTotal,
    maxProfit,
    maxLoss,
    breakevens,
    expiryPayoff,
    theoreticalPnl,
    missingIvLegs,
  };
}
