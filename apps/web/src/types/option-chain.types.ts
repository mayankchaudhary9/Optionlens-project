export type OptionType = "CE" | "PE";

export interface OptionChainRecord {
  strike: number;
  type: OptionType;
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
}

export interface CsvRowValidationError {
  row: number;
  field: string;
  message: string;
}

export interface OptionChainSnapshotSummary {
  id: string;
  symbol: string;
  expiry: string;
  spotPrice: number;
  lotSize: number;
  snapshotTime: string;
  recordCount: number;
  createdAt: string;
}

export interface OptionChainSnapshotDetail extends OptionChainSnapshotSummary {
  records: OptionChainRecord[];
}

export interface UploadOptionChainResponse {
  message: string;
  snapshot: OptionChainSnapshotDetail;
}

export interface OptionChainListResponse {
  snapshots: OptionChainSnapshotSummary[];
}

export interface OptionChainDetailResponse {
  snapshot: OptionChainSnapshotDetail;
}

export interface DeleteOptionChainResponse {
  message: string;
  id: string;
}
