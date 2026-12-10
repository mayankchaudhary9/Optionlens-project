export type OptionType = 'CE' | 'PE';
export type LegPosition = 'BUY' | 'SELL';

export interface PricingStrategyLegInput {
  legOrder: number;
  position: LegPosition;
  optionType: OptionType;
  strike: number;
  lots: number;
  ltp: number;
}

export interface BlackScholesInput {
  spot: number;
  strike: number;
  timeToExpiry: number;
  riskFreeRate: number;
  volatility: number;
  optionType: OptionType;
}

export interface GreeksResult {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

export interface LegPricingAnalysis {
  legOrder: number;
  position: LegPosition;
  optionType: OptionType;
  strike: number;
  lots: number;
  lotSize: number;
  ltp: number;
  impliedVolatility: number | null;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

export interface PayoffCurvePoint {
  underlyingPrice: number;
  pnl: number;
}

export type ProfitLossBound =
  | { type: 'FINITE'; value: number }
  | { type: 'UNLIMITED' };

export interface StrategyPayoffAnalysis {
  netPremiumPerUnit: number;
  netPremiumTotal: number;
  maxProfit: ProfitLossBound;
  maxLoss: ProfitLossBound;
  breakevens: number[];
  expiryPayoff: PayoffCurvePoint[];
  theoreticalPnl: PayoffCurvePoint[];
  missingIvLegs: number[];
}

export interface FullStrategyCalculationResult {
  riskFreeRate: number;
  timeToExpiryYears: number;
  legs: LegPricingAnalysis[];
  netGreeks: GreeksResult;
  payoff: StrategyPayoffAnalysis;
}
