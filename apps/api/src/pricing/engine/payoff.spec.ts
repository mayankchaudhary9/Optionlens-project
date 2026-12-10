import { describe, expect, it } from '@jest/globals';
import { PricingService } from '../pricing.service.js';
import {
  calculateExactBreakevens,
  calculateMaxProfitAndLoss,
  calculateStrategyExpiryPnl,
} from './payoff.js';
import type { PricingStrategyLegInput } from './pricing.types.js';

describe('Payoff and P&L Calculator', () => {
  const ironCondorLegs: PricingStrategyLegInput[] = [
    { legOrder: 1, position: 'BUY', optionType: 'PE', strike: 24800, lots: 1, ltp: 50 },
    { legOrder: 2, position: 'SELL', optionType: 'PE', strike: 24900, lots: 1, ltp: 90 },
    { legOrder: 3, position: 'SELL', optionType: 'CE', strike: 25100, lots: 1, ltp: 85 },
    { legOrder: 4, position: 'BUY', optionType: 'CE', strike: 25200, lots: 1, ltp: 45 },
  ];
  // Net credit = (90 - 50) + (85 - 45) = 80 per unit
  // Wing width = 100 => max loss per unit = 80 - 100 = -20

  it('6. calculates Iron Condor maximum profit accurately with lotSize', () => {
    const lotSize = 75;
    const { maxProfit } = calculateMaxProfitAndLoss(ironCondorLegs, lotSize);
    expect(maxProfit).toEqual({ type: 'FINITE', value: 80 * 75 });
  });

  it('7. calculates Iron Condor maximum loss accurately with lotSize', () => {
    const lotSize = 75;
    const { maxLoss } = calculateMaxProfitAndLoss(ironCondorLegs, lotSize);
    expect(maxLoss).toEqual({ type: 'FINITE', value: -20 * 75 });
  });

  it('8. calculates both Iron Condor breakeven points exactly', () => {
    const breakevens = calculateExactBreakevens(ironCondorLegs, 75);
    expect(breakevens).toEqual([24820, 25180]);
  });

  it('9. identifies Short Straddle unlimited loss and finite max profit', () => {
    const shortStraddleLegs: PricingStrategyLegInput[] = [
      { legOrder: 1, position: 'SELL', optionType: 'CE', strike: 25000, lots: 1, ltp: 150 },
      { legOrder: 2, position: 'SELL', optionType: 'PE', strike: 25000, lots: 1, ltp: 130 },
    ];

    const { maxProfit, maxLoss } = calculateMaxProfitAndLoss(
      shortStraddleLegs,
      50,
    );
    const breakevens = calculateExactBreakevens(shortStraddleLegs, 50);

    expect(maxProfit).toEqual({ type: 'FINITE', value: 280 * 50 });
    expect(maxLoss).toEqual({ type: 'UNLIMITED' });
    expect(breakevens).toEqual([24720, 25280]);
  });

  it('10 & 11. applies BUY/SELL position signs and lot size multiplication on expiry P&L', () => {
    const buyCall: PricingStrategyLegInput[] = [
      { legOrder: 1, position: 'BUY', optionType: 'CE', strike: 25000, lots: 2, ltp: 150 },
    ];
    const sellCall: PricingStrategyLegInput[] = [
      { legOrder: 1, position: 'SELL', optionType: 'CE', strike: 25000, lots: 2, ltp: 150 },
    ];

    // At 25300: intrinsic = 300, BUY P&L per unit = +150, SELL P&L per unit = -150
    // Scaled by 2 lots * 75 lotSize = 150 * 150 = 22500
    expect(calculateStrategyExpiryPnl(25300, buyCall, 75)).toBe(22500);
    expect(calculateStrategyExpiryPnl(25300, sellCall, 75)).toBe(-22500);
  });

  it('generates Today Theoretical P&L curve equal to ~0 at current spot price', () => {
    const service = new PricingService();
    const analysis = service.analyzeStrategy({
      spotPrice: 25000,
      lotSize: 75,
      expiry: '2026-12-31',
      snapshotTime: '2026-12-09T15:30:00+05:30',
      legs: [
        { legOrder: 1, position: 'BUY', optionType: 'CE', strike: 25000, lots: 1, ltp: 320 },
        { legOrder: 2, position: 'SELL', optionType: 'CE', strike: 25200, lots: 1, ltp: 210 },
      ],
    });

    const spotPoint = analysis.payoff.theoreticalPnl.find(
      (pt) => Math.abs(pt.underlyingPrice - 25000) < 1e-6,
    );
    expect(spotPoint).toBeDefined();
    expect(Math.abs(spotPoint!.pnl)).toBeLessThan(0.5);
    expect(analysis.payoff.expiryPayoff.length).toBeGreaterThan(20);
  });
});
