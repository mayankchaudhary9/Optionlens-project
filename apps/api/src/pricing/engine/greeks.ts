import {
  calculateD1D2,
  normalCdf,
  normalPdf,
} from './black-scholes.js';
import { DAYS_PER_YEAR } from './time-to-expiry.js';
import type {
  BlackScholesInput,
  GreeksResult,
  LegPosition,
} from './pricing.types.js';

/**
 * Calculates European Black-Scholes Greeks for a single unit (1x) long option:
 * - Delta: dV / dS (dimensionless)
 * - Gamma: d^2V / dS^2 (per 1-unit move in underlying)
 * - Theta: dV / dt per calendar day (annual theta divided by 365)
 * - Vega: dV / d(sigma) per 1 volatility percentage point (raw vega / 100)
 * - Rho: dV / dr per 1 interest rate percentage point (raw rho / 100)
 */
export function calculateUnitGreeks(input: BlackScholesInput): GreeksResult {
  const { spot, strike, timeToExpiry, riskFreeRate, volatility, optionType } =
    input;
  const { d1, d2, sqrtT } = calculateD1D2(
    spot,
    strike,
    timeToExpiry,
    riskFreeRate,
    volatility,
  );

  const pdfD1 = normalPdf(d1);
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);

  const gamma = pdfD1 / (spot * volatility * sqrtT);
  const vega = (spot * pdfD1 * sqrtT) / 100;

  if (optionType === 'CE') {
    const delta = normalCdf(d1);
    const annualTheta =
      -(spot * pdfD1 * volatility) / (2 * sqrtT) -
      riskFreeRate * strike * discountFactor * normalCdf(d2);
    const rho = (strike * timeToExpiry * discountFactor * normalCdf(d2)) / 100;

    return {
      delta,
      gamma,
      theta: annualTheta / DAYS_PER_YEAR,
      vega,
      rho,
    };
  }

  const delta = normalCdf(d1) - 1;
  const annualTheta =
    -(spot * pdfD1 * volatility) / (2 * sqrtT) +
    riskFreeRate * strike * discountFactor * normalCdf(-d2);
  const rho =
    -(strike * timeToExpiry * discountFactor * normalCdf(-d2)) / 100;

  return {
    delta,
    gamma,
    theta: annualTheta / DAYS_PER_YEAR,
    vega,
    rho,
  };
}

/**
 * Scales unit Greeks by position sign (+1 BUY, -1 SELL) and total quantity (lots * lotSize).
 */
export function scalePositionGreeks(
  unitGreeks: GreeksResult,
  position: LegPosition,
  lots: number,
  lotSize: number,
): GreeksResult {
  const sign = position === 'BUY' ? 1 : -1;
  const multiplier = sign * lots * lotSize;

  return {
    delta: unitGreeks.delta * multiplier,
    gamma: unitGreeks.gamma * multiplier,
    theta: unitGreeks.theta * multiplier,
    vega: unitGreeks.vega * multiplier,
    rho: unitGreeks.rho * multiplier,
  };
}

export function zeroGreeks(): GreeksResult {
  return {
    delta: 0,
    gamma: 0,
    theta: 0,
    vega: 0,
    rho: 0,
  };
}

export function sumNetGreeks(legGreeks: GreeksResult[]): GreeksResult {
  return legGreeks.reduce<GreeksResult>(
    (acc, item) => ({
      delta: acc.delta + item.delta,
      gamma: acc.gamma + item.gamma,
      theta: acc.theta + item.theta,
      vega: acc.vega + item.vega,
      rho: acc.rho + item.rho,
    }),
    zeroGreeks(),
  );
}
