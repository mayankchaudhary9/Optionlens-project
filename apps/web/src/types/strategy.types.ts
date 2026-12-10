export type LegPosition = "BUY" | "SELL";
export type OptionType = "CE" | "PE";

export interface StrategyLegInput {
  position: LegPosition;
  optionType: OptionType;
  strike: number;
  lots: number;
}

export interface StrategyLeg extends StrategyLegInput {
  id: string;
  legOrder: number;
  ltp: number;
}

export interface StrategyDetail {
  id: string;
  userId: string;
  snapshotId: string;
  name: string;
  symbol: string;
  expiry: string;
  spotPrice: number;
  lotSize: number;
  legs: StrategyLeg[];
  createdAt: string;
  updatedAt: string;
}

export interface SaveStrategyPayload {
  snapshotId: string;
  name: string;
  legs: StrategyLegInput[];
}

export interface SaveStrategyResponse {
  message: string;
  strategy: StrategyDetail;
}

export interface StrategyListResponse {
  strategies: StrategyDetail[];
}

export interface StrategyDetailResponse {
  strategy: StrategyDetail;
}

export interface DeleteStrategyResponse {
  message: string;
  id: string;
}

export interface LegPricingResult {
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

export interface GreeksSummary {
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
  | { type: "FINITE"; value: number }
  | { type: "UNLIMITED" };

export interface StrategyResultSnapshot {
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
  legs: LegPricingResult[];
  netGreeks: GreeksSummary;
  maxProfit: ProfitLossBound;
  maxLoss: ProfitLossBound;
  breakevens: number[];
  expiryPayoff: PayoffCurvePoint[];
  theoreticalPnl: PayoffCurvePoint[];
  missingIvLegs: number[];
  calculatedAt: string;
}

export interface CalculateStrategyResponse {
  message: string;
  result: StrategyResultSnapshot;
}

export interface StrategyResultsResponse {
  result: StrategyResultSnapshot;
}
