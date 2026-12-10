import { CsvError, parse } from 'csv-parse/sync';
import type {
  CsvRowValidationError,
  OptionChainRecordItem,
  OptionType,
} from './option-chain.types.js';

export const REQUIRED_CSV_COLUMNS = [
  'symbol',
  'expiry',
  'strike',
  'type',
  'ltp',
  'bid',
  'ask',
  'oi',
] as const;

export interface CsvValidationMetadata {
  symbol: string;
  expiry: string;
}

export interface CsvValidationResult {
  records: OptionChainRecordItem[];
  errors: CsvRowValidationError[];
}

/**
 * Validates that a YYYY-MM-DD string represents an actual calendar date.
 */
export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

/**
 * Parses a snapshot timestamp string into a Date, interpreting timezone-naive
 * ISO strings (such as HTML datetime-local values) as IST (+05:30).
 */
export function parseSnapshotTimestamp(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const hasExplicitOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  const naiveIsoMatch =
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(
      trimmed,
    );

  let normalized = trimmed;
  if (!hasExplicitOffset && naiveIsoMatch) {
    const [, datePart, hmPart, secPart = '00', msPart] = naiveIsoMatch;
    normalized = msPart
      ? `${datePart}T${hmPart}:${secPart}.${msPart}+05:30`
      : `${datePart}T${hmPart}:${secPart}+05:30`;
  }

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseFiniteNumber(raw: string | undefined): number | null {
  if (raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses and validates option-chain CSV text against required columns,
 * numeric bounds, bid/ask consistency, duplicate strike+type pairs,
 * and upload metadata.
 */
export function parseAndValidateOptionChainCsv(
  csvContent: string,
  metadata: CsvValidationMetadata,
): CsvValidationResult {
  const errors: CsvRowValidationError[] = [];
  const trimmedContent = csvContent.replace(/^\uFEFF/, '').trim();

  if (!trimmedContent) {
    return {
      records: [],
      errors: [{ row: 1, field: 'file', message: 'CSV file is empty' }],
    };
  }

  let rawRows: string[][];
  try {
    rawRows = parse(trimmedContent, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as string[][];
  } catch (error) {
    const message =
      error instanceof CsvError
        ? error.message
        : 'Unable to parse CSV file structure';
    return {
      records: [],
      errors: [{ row: 1, field: 'file', message }],
    };
  }

  if (rawRows.length === 0) {
    return {
      records: [],
      errors: [{ row: 1, field: 'file', message: 'CSV file has no headers' }],
    };
  }

  const headers = rawRows[0].map((header) => header.trim().toLowerCase());
  const headerIndex = new Map<string, number>();
  headers.forEach((header, idx) => {
    if (header && !headerIndex.has(header)) {
      headerIndex.set(header, idx);
    }
  });

  for (const requiredCol of REQUIRED_CSV_COLUMNS) {
    if (!headerIndex.has(requiredCol)) {
      errors.push({
        row: 1,
        field: requiredCol,
        message: `Missing required CSV column "${requiredCol}"`,
      });
    }
  }

  if (errors.length > 0) {
    return { records: [], errors };
  }

  if (rawRows.length === 1) {
    return {
      records: [],
      errors: [
        { row: 2, field: 'file', message: 'CSV file contains no option rows' },
      ],
    };
  }

  const expectedSymbol = metadata.symbol.trim().toUpperCase();
  const expectedExpiry = metadata.expiry.trim();
  const seenKeys = new Set<string>();
  const records: OptionChainRecordItem[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const rowNumber = i + 1;
    const row = rawRows[i];

    if (row.length !== headers.length) {
      errors.push({
        row: rowNumber,
        field: 'row',
        message: `Expected ${headers.length} columns but found ${row.length}`,
      });
      continue;
    }

    const readCell = (col: (typeof REQUIRED_CSV_COLUMNS)[number]): string =>
      (row[headerIndex.get(col)!] ?? '').trim();

    const rowSymbol = readCell('symbol').toUpperCase();
    const rowExpiry = readCell('expiry');
    const rowTypeRaw = readCell('type').toUpperCase();
    const strike = parseFiniteNumber(readCell('strike'));
    const ltp = parseFiniteNumber(readCell('ltp'));
    const bid = parseFiniteNumber(readCell('bid'));
    const ask = parseFiniteNumber(readCell('ask'));
    const oi = parseFiniteNumber(readCell('oi'));

    let rowHasError = false;
    const addRowError = (field: string, message: string) => {
      rowHasError = true;
      errors.push({ row: rowNumber, field, message });
    };

    if (!rowSymbol) {
      addRowError('symbol', 'Symbol is required');
    } else if (rowSymbol !== expectedSymbol) {
      addRowError(
        'symbol',
        `Row symbol "${rowSymbol}" does not match metadata symbol "${expectedSymbol}"`,
      );
    }

    if (!rowExpiry) {
      addRowError('expiry', 'Expiry is required');
    } else if (!isValidCalendarDate(rowExpiry)) {
      addRowError('expiry', `Invalid expiry date "${rowExpiry}" (expected YYYY-MM-DD)`);
    } else if (rowExpiry !== expectedExpiry) {
      addRowError(
        'expiry',
        `Row expiry "${rowExpiry}" does not match metadata expiry "${expectedExpiry}"`,
      );
    }

    if (strike === null || strike <= 0) {
      addRowError('strike', 'Strike must be a positive number');
    }

    let optionType: OptionType | null = null;
    if (rowTypeRaw === 'CE' || rowTypeRaw === 'PE') {
      optionType = rowTypeRaw;
    } else {
      addRowError('type', `Option type must be CE or PE (received "${rowTypeRaw}")`);
    }

    if (ltp === null || ltp < 0) {
      addRowError('ltp', 'LTP must be a non-negative number');
    }

    if (bid === null || bid < 0) {
      addRowError('bid', 'Bid must be a non-negative number');
    }

    if (ask === null || ask < 0) {
      addRowError('ask', 'Ask must be a non-negative number');
    }

    if (bid !== null && ask !== null && bid >= 0 && ask >= 0 && bid > ask) {
      addRowError('bid', `Bid (${bid}) cannot be greater than ask (${ask})`);
    }

    if (oi === null || oi < 0) {
      addRowError('oi', 'Open interest (oi) must be a non-negative number');
    }

    if (strike !== null && strike > 0 && optionType !== null) {
      const compositeKey = `${strike}:${optionType}`;
      if (seenKeys.has(compositeKey)) {
        addRowError(
          'strike',
          `Duplicate strike ${strike} and option type ${optionType}`,
        );
      } else {
        seenKeys.add(compositeKey);
      }
    }

    if (!rowHasError && strike !== null && optionType !== null && ltp !== null && bid !== null && ask !== null && oi !== null) {
      records.push({
        strike,
        type: optionType,
        ltp,
        bid,
        ask,
        oi,
      });
    }
  }

  return { records, errors };
}
