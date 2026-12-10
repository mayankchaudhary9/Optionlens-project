export type OptionType = 'CE' | 'PE';

export interface UploadedCsvFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface OptionChainRecordItem {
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
  records: OptionChainRecordItem[];
}
