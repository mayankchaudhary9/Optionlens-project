import {
  DEFAULT_RISK_FREE_RATE,
  blackScholesPrice,
  calculateD1D2,
  normalPdf,
} from './black-scholes.js';
import type { OptionType } from './pricing.types.js';

export interface ImpliedVolatilityInput {
  marketPrice: number;
  spot: number;
  strike: number;
  timeToExpiry: number;
  riskFreeRate?: number;
  optionType: OptionType;
  tolerance?: number;
  maxIterations?: number;
}

const MIN_VOL = 1e-5;
const INITIAL_MAX_VOL = 5.0;
const EXPANDED_MAX_VOL = 20.0;
const BOUND_EPSILON = 1e-8;

/**
 * Solves implied volatility from option LTP using Newton-Raphson with
 * bisection fallback. Returns null when inputs or market price are outside
 * theoretical no-arbitrage bounds so callers can handle unavailable IV gracefully.
 */
export function solveImpliedVolatility(
  input: ImpliedVolatilityInput,
): number | null {
  const {
    marketPrice,
    spot,
    strike,
    timeToExpiry,
    riskFreeRate = DEFAULT_RISK_FREE_RATE,
    optionType,
    tolerance = 1e-6,
    maxIterations = 100,
  } = input;

  if (
    !Number.isFinite(marketPrice) ||
    marketPrice <= 0 ||
    !Number.isFinite(spot) ||
    spot <= 0 ||
    !Number.isFinite(strike) ||
    strike <= 0 ||
    !Number.isFinite(timeToExpiry) ||
    timeToExpiry <= 0 ||
    !Number.isFinite(riskFreeRate)
  ) {
    return null;
  }

  const discountedStrike = strike * Math.exp(-riskFreeRate * timeToExpiry);
  const lowerBound =
    optionType === 'CE'
      ? Math.max(0, spot - discountedStrike)
      : Math.max(0, discountedStrike - spot);
  const upperBound = optionType === 'CE' ? spot : discountedStrike;

  if (
    marketPrice <= lowerBound + BOUND_EPSILON ||
    marketPrice >= upperBound - BOUND_EPSILON
  ) {
    return null;
  }

  let low = MIN_VOL;
  let high = INITIAL_MAX_VOL;

  const priceAtHigh = blackScholesPrice({
    spot,
    strike,
    timeToExpiry,
    riskFreeRate,
    volatility: high,
    optionType,
  });

  if (priceAtHigh < marketPrice) {
    high = EXPANDED_MAX_VOL;
    const priceAtExpandedHigh = blackScholesPrice({
      spot,
      strike,
      timeToExpiry,
      riskFreeRate,
      volatility: high,
      optionType,
    });
    if (priceAtExpandedHigh < marketPrice) {
      return null;
    }
  }

  // Brenner-Subrahmanyam starting guess clamped inside [low, high]
  const approxInitial =
    Math.sqrt((2 * Math.PI) / timeToExpiry) * (marketPrice / spot);
  let sigma = Math.min(Math.max(approxInitial, low * 10), high * 0.5);
  if (!Number.isFinite(sigma) || sigma <= low || sigma >= high) {
    sigma = 0.25;
  }

  let bestSigma = sigma;
  let bestAbsError = Number.POSITIVE_INFINITY;

  for (let i = 0; i < maxIterations; i++) {
    const modelPrice = blackScholesPrice({
      spot,
      strike,
      timeToExpiry,
      riskFreeRate,
      volatility: sigma,
      optionType,
    });
    const diff = modelPrice - marketPrice;
    const absDiff = Math.abs(diff);

    if (absDiff < bestAbsError) {
      bestAbsError = absDiff;
      bestSigma = sigma;
    }

    if (absDiff <= tolerance) {
      return sigma;
    }

    if (diff < 0) {
      low = sigma;
    } else {
      high = sigma;
    }

    const { d1, sqrtT } = calculateD1D2(
      spot,
      strike,
      timeToExpiry,
      riskFreeRate,
      sigma,
    );
    const rawVega = spot * normalPdf(d1) * sqrtT;

    let nextSigma =
      rawVega > 1e-8 ? sigma - diff / rawVega : 0.5 * (low + high);

    if (
      !Number.isFinite(nextSigma) ||
      nextSigma <= low ||
      nextSigma >= high
    ) {
      nextSigma = 0.5 * (low + high);
    }

    if (Math.abs(nextSigma - sigma) <= tolerance * 0.1 && absDiff <= 1e-4) {
      return nextSigma;
    }

    sigma = nextSigma;
  }

  return bestAbsError <= 1e-4 ? bestSigma : null;
}
