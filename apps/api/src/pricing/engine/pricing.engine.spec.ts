import { describe, expect, it } from '@jest/globals';
import {
  DEFAULT_RISK_FREE_RATE,
  blackScholesPrice,
} from './black-scholes.js';
import {
  calculateUnitGreeks,
  scalePositionGreeks,
  sumNetGreeks,
} from './greeks.js';
import { solveImpliedVolatility } from './implied-volatility.js';
import { calculateTimeToExpiry } from './time-to-expiry.js';

describe('Options Pricing Engine (Black-Scholes, IV, Greeks, Time to Expiry)', () => {
  it('1. calculates Black-Scholes European call price accurately', () => {
    // Standard textbook case: S=100, K=100, T=1, r=0.05, sigma=0.2 => ~10.4506
    const callPrice = blackScholesPrice({
      spot: 100,
      strike: 100,
      timeToExpiry: 1,
      riskFreeRate: 0.05,
      volatility: 0.2,
      optionType: 'CE',
    });

    expect(callPrice).toBeCloseTo(10.4506, 3);
  });

  it('2. calculates Black-Scholes European put price accurately', () => {
    // S=100, K=100, T=1, r=0.05, sigma=0.2 => ~5.5735
    const putPrice = blackScholesPrice({
      spot: 100,
      strike: 100,
      timeToExpiry: 1,
      riskFreeRate: 0.05,
      volatility: 0.2,
      optionType: 'PE',
    });

    expect(putPrice).toBeCloseTo(5.5735, 3);
  });

  it('3. recovers known implied volatility via solver and returns null outside bounds', () => {
    const knownSigma = 0.235;
    const marketCall = blackScholesPrice({
      spot: 25000,
      strike: 25100,
      timeToExpiry: 22 / 365,
      riskFreeRate: DEFAULT_RISK_FREE_RATE,
      volatility: knownSigma,
      optionType: 'CE',
    });

    const solvedCallIv = solveImpliedVolatility({
      marketPrice: marketCall,
      spot: 25000,
      strike: 25100,
      timeToExpiry: 22 / 365,
      riskFreeRate: DEFAULT_RISK_FREE_RATE,
      optionType: 'CE',
    });

    expect(solvedCallIv).not.toBeNull();
    expect(solvedCallIv!).toBeCloseTo(knownSigma, 5);

    const knownPutSigma = 0.182;
    const marketPut = blackScholesPrice({
      spot: 25000,
      strike: 24800,
      timeToExpiry: 22 / 365,
      riskFreeRate: DEFAULT_RISK_FREE_RATE,
      volatility: knownPutSigma,
      optionType: 'PE',
    });

    const solvedPutIv = solveImpliedVolatility({
      marketPrice: marketPut,
      spot: 25000,
      strike: 24800,
      timeToExpiry: 22 / 365,
      riskFreeRate: DEFAULT_RISK_FREE_RATE,
      optionType: 'PE',
    });

    expect(solvedPutIv).not.toBeNull();
    expect(solvedPutIv!).toBeCloseTo(knownPutSigma, 5);

    // Price below intrinsic lower bound => null (does not crash)
    expect(
      solveImpliedVolatility({
        marketPrice: 10,
        spot: 25500,
        strike: 25000,
        timeToExpiry: 22 / 365,
        optionType: 'CE',
      }),
    ).toBeNull();
  });

  it('4. satisfies put-call parity C - P = S - K * exp(-rT)', () => {
    const spot = 25040;
    const strike = 25100;
    const timeToExpiry = 30 / 365;
    const riskFreeRate = DEFAULT_RISK_FREE_RATE;
    const volatility = 0.17;

    const callPrice = blackScholesPrice({
      spot,
      strike,
      timeToExpiry,
      riskFreeRate,
      volatility,
      optionType: 'CE',
    });
    const putPrice = blackScholesPrice({
      spot,
      strike,
      timeToExpiry,
      riskFreeRate,
      volatility,
      optionType: 'PE',
    });

    const rhs = spot - strike * Math.exp(-riskFreeRate * timeToExpiry);
    expect(callPrice - putPrice).toBeCloseTo(rhs, 6);
  });

  it('5. computes Delta, Gamma, Theta (per day), Vega (per 1%), and Rho (per 1%)', () => {
    const input = {
      spot: 100,
      strike: 100,
      timeToExpiry: 1,
      riskFreeRate: 0.05,
      volatility: 0.2,
      optionType: 'CE' as const,
    };

    const callGreeks = calculateUnitGreeks(input);
    const putGreeks = calculateUnitGreeks({ ...input, optionType: 'PE' });

    // Call Delta - Put Delta = 1
    expect(callGreeks.delta).toBeCloseTo(0.6368, 3);
    expect(putGreeks.delta).toBeCloseTo(callGreeks.delta - 1, 6);

    // Gamma & Vega equal for call and put at same strike
    expect(callGreeks.gamma).toBeCloseTo(putGreeks.gamma, 8);
    expect(callGreeks.vega).toBeCloseTo(putGreeks.vega, 8);
    expect(callGreeks.vega).toBeCloseTo(0.3752, 3); // per 1% IV move

    // Theta is negative for long ATM options and expressed per calendar day
    expect(callGreeks.theta).toBeCloseTo(-6.414 / 365, 4);
    expect(putGreeks.theta).toBeCloseTo(-1.6579 / 365, 4);

    // Rho per 1% rate move: positive for call, negative for put
    expect(callGreeks.rho).toBeCloseTo(0.5323, 3);
    expect(putGreeks.rho).toBeCloseTo(-0.4189, 3);
  });

  it('10 & 11. reverses Greek signs for SELL positions and scales by lots * lotSize', () => {
    const unit = calculateUnitGreeks({
      spot: 25000,
      strike: 25000,
      timeToExpiry: 20 / 365,
      riskFreeRate: DEFAULT_RISK_FREE_RATE,
      volatility: 0.16,
      optionType: 'CE',
    });

    const buyTwoLots = scalePositionGreeks(unit, 'BUY', 2, 75);
    const sellTwoLots = scalePositionGreeks(unit, 'SELL', 2, 75);

    expect(buyTwoLots.delta).toBeCloseTo(unit.delta * 150, 8);
    expect(sellTwoLots.delta).toBeCloseTo(-unit.delta * 150, 8);
    expect(sellTwoLots.theta).toBeGreaterThan(0);
    expect(sellTwoLots.gamma).toBeLessThan(0);

    const netFlat = sumNetGreeks([buyTwoLots, sellTwoLots]);
    expect(netFlat.delta).toBeCloseTo(0, 8);
    expect(netFlat.gamma).toBeCloseTo(0, 8);
    expect(netFlat.theta).toBeCloseTo(0, 8);
    expect(netFlat.vega).toBeCloseTo(0, 8);
    expect(netFlat.rho).toBeCloseTo(0, 8);
  });

  it('12. calculates time to expiry using 15:30 IST and rejects expired snapshots', () => {
    // 2026-12-09 15:30 IST to 2026-12-31 15:30 IST is exactly 22 calendar days
    const tte = calculateTimeToExpiry('2026-12-09T15:30:00+05:30', '2026-12-31');
    expect(tte.calendarDays).toBeCloseTo(22, 8);
    expect(tte.timeToExpiryYears).toBeCloseTo(22 / 365, 8);

    // Same day at 10:30 IST -> 5 hours (5/24 day) remaining
    const sameDay = calculateTimeToExpiry('2026-12-31T10:30', '2026-12-31');
    expect(sameDay.calendarDays).toBeCloseTo(5 / 24, 8);

    // At expiry (15:30 IST) or past expiry -> throws
    expect(() =>
      calculateTimeToExpiry('2026-12-31T15:30:00+05:30', '2026-12-31'),
    ).toThrow();
    expect(() =>
      calculateTimeToExpiry('2027-01-01T10:00:00+05:30', '2026-12-31'),
    ).toThrow();
  });
});
