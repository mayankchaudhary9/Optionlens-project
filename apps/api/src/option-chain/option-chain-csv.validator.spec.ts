import { describe, expect, it } from '@jest/globals';
import {
  isValidCalendarDate,
  parseAndValidateOptionChainCsv,
  parseSnapshotTimestamp,
} from './option-chain-csv.validator.js';

describe('option-chain-csv.validator', () => {
  const metadata = { symbol: 'NIFTY', expiry: '2026-12-31' };

  it('parses and validates a valid option-chain CSV', () => {
    const csv = [
      'symbol,expiry,strike,type,ltp,bid,ask,oi',
      'NIFTY,2026-12-31,25000,CE,150,148,152,12000',
      'NIFTY,2026-12-31,25000,PE,130,128,132,15000',
      'NIFTY,2026-12-31,25100,CE,100,98,102,10000',
      'NIFTY,2026-12-31,25100,PE,180,178,182,11000',
    ].join('\n');

    const result = parseAndValidateOptionChainCsv(csv, metadata);
    expect(result.errors).toEqual([]);
    expect(result.records).toHaveLength(4);
    expect(result.records[0]).toEqual({
      strike: 25000,
      type: 'CE',
      ltp: 150,
      bid: 148,
      ask: 152,
      oi: 12000,
    });
  });

  it('rejects missing required CSV columns', () => {
    const csv = [
      'symbol,expiry,strike,type,ltp,oi',
      'NIFTY,2026-12-31,25000,CE,150,12000',
    ].join('\n');

    const result = parseAndValidateOptionChainCsv(csv, metadata);
    expect(result.records).toEqual([]);
    expect(result.errors.map((e) => e.field)).toEqual(['bid', 'ask']);
    expect(result.errors[0].row).toBe(1);
  });

  it('rejects duplicate strike and option type combinations', () => {
    const csv = [
      'symbol,expiry,strike,type,ltp,bid,ask,oi',
      'NIFTY,2026-12-31,25000,CE,150,148,152,12000',
      'NIFTY,2026-12-31,25000,CE,155,153,157,13000',
    ].join('\n');

    const result = parseAndValidateOptionChainCsv(csv, metadata);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      row: 3,
      field: 'strike',
    });
    expect(result.errors[0].message).toContain('Duplicate strike 25000 and option type CE');
  });

  it('rejects negative prices and bid greater than ask', () => {
    const csv = [
      'symbol,expiry,strike,type,ltp,bid,ask,oi',
      'NIFTY,2026-12-31,25000,CE,-10,148,152,12000',
      'NIFTY,2026-12-31,25000,PE,130,140,132,15000',
    ].join('\n');

    const result = parseAndValidateOptionChainCsv(csv, metadata);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 2, field: 'ltp' }),
        expect.objectContaining({ row: 3, field: 'bid' }),
      ]),
    );
  });

  it('rejects invalid option types and metadata mismatches', () => {
    const csv = [
      'symbol,expiry,strike,type,ltp,bid,ask,oi',
      'BANKNIFTY,2026-11-30,25000,CALL,150,148,152,12000',
    ].join('\n');

    const result = parseAndValidateOptionChainCsv(csv, metadata);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 2, field: 'symbol' }),
        expect.objectContaining({ row: 2, field: 'expiry' }),
        expect.objectContaining({ row: 2, field: 'type' }),
      ]),
    );
  });

  it('validates calendar dates and IST-default snapshot timestamps', () => {
    expect(isValidCalendarDate('2026-12-31')).toBe(true);
    expect(isValidCalendarDate('2026-02-30')).toBe(false);

    const parsed = parseSnapshotTimestamp('2026-12-09T10:30');
    expect(parsed).toBeInstanceOf(Date);
    expect(parsed?.toISOString()).toBe('2026-12-09T05:00:00.000Z');
  });
});
