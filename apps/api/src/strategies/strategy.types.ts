export type LegPositionType = 'BUY' | 'SELL';
export type OptionTypeValue = 'CE' | 'PE';

export interface StrategyLegItem {
  id: string;
  legOrder: number;
  position: LegPositionType;
  optionType: OptionTypeValue;
  strike: number;
  lots: number;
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
  legs: StrategyLegItem[];
  createdAt: string;
  updatedAt: string;
}
