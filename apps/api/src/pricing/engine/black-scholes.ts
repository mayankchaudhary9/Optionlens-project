import type { BlackScholesInput } from './pricing.types.js';

export const DEFAULT_RISK_FREE_RATE = 0.065; // 6.5% p.a.

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

/**
 * Standard normal probability density function N'(x).
 */
export function normalPdf(x: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * x * x);
}

/**
 * Error function approximation (Abramowitz & Stegun 7.1.26, max error < 1.5e-7).
 */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);

  const p = 0.3275911;
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;

  const t = 1 / (1 + p * absX);
  const poly =
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t);
  const y = 1 - poly * Math.exp(-absX * absX);

  return sign * y;
}

/**
 * Standard normal cumulative distribution function N(x).
 */
export function normalCdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

export function validateBlackScholesInputs(
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  volatility: number,
): void {
  if (!Number.isFinite(spot) || spot <= 0) {
    throw new Error('Spot price must be a finite positive number');
  }
  if (!Number.isFinite(strike) || strike <= 0) {
    throw new Error('Strike price must be a finite positive number');
  }
  if (!Number.isFinite(timeToExpiry) || timeToExpiry <= 0) {
    throw new Error('Time to expiry must be a finite positive number');
  }
  if (!Number.isFinite(riskFreeRate)) {
    throw new Error('Risk-free rate must be a finite number');
  }
  if (!Number.isFinite(volatility) || volatility <= 0) {
    throw new Error('Volatility must be a finite positive number');
  }
}

export function calculateD1D2(
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  volatility: number,
): { d1: number; d2: number; sqrtT: number } {
  validateBlackScholesInputs(
    spot,
    strike,
    timeToExpiry,
    riskFreeRate,
    volatility,
  );

  const sqrtT = Math.sqrt(timeToExpiry);
  const d1 =
    (Math.log(spot / strike) +
      (riskFreeRate + 0.5 * volatility * volatility) * timeToExpiry) /
    (volatility * sqrtT);
  const d2 = d1 - volatility * sqrtT;

  return { d1, d2, sqrtT };
}

/**
 * Computes European Black-Scholes option price (no dividends).
 */
export function blackScholesPrice(input: BlackScholesInput): number {
  const { spot, strike, timeToExpiry, riskFreeRate, volatility, optionType } =
    input;
  const { d1, d2 } = calculateD1D2(
    spot,
    strike,
    timeToExpiry,
    riskFreeRate,
    volatility,
  );
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);

  if (optionType === 'CE') {
    return spot * normalCdf(d1) - strike * discountFactor * normalCdf(d2);
  }

  return strike * discountFactor * normalCdf(-d2) - spot * normalCdf(-d1);
}
