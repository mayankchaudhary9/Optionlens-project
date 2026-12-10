const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const DAYS_PER_YEAR = 365;

export interface TimeToExpiryResult {
  timeToExpiryYears: number;
  calendarDays: number;
  snapshotUtc: Date;
  expiryUtc: Date;
}

function parseIstDateTime(raw: Date | string): Date {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new Error('Invalid snapshot timestamp');
    }
    return raw;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Snapshot timestamp is required');
  }

  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  const naiveMatch =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(
      trimmed,
    );

  if (!hasOffset && naiveMatch) {
    const [, y, m, d, hh, mm, ss = '0', ms = '0'] = naiveMatch;
    const istWallUtc = Date.UTC(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss),
      Number(ms.padEnd(3, '0')),
    );
    return new Date(istWallUtc - IST_OFFSET_MS);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid snapshot timestamp "${raw}"`);
  }
  return parsed;
}

/**
 * Parses a YYYY-MM-DD expiry date string into its 15:30:00 IST UTC instant.
 */
export function parseExpiry1530Ist(expiryDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiryDate.trim());
  if (!match) {
    throw new Error(`Invalid expiry date "${expiryDate}" (expected YYYY-MM-DD)`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new Error(`Calendar-invalid expiry date "${expiryDate}"`);
  }

  const ist1530Utc = Date.UTC(year, month - 1, day, 15, 30, 0, 0);
  return new Date(ist1530Utc - IST_OFFSET_MS);
}

/**
 * Computes time to expiry as exact calendar days (in IST up to 15:30 IST)
 * divided by 365. Rejects snapshots at or after expiry.
 */
export function calculateTimeToExpiry(
  snapshotTime: Date | string,
  expiryDate: string,
): TimeToExpiryResult {
  const snapshotUtc = parseIstDateTime(snapshotTime);
  const expiryUtc = parseExpiry1530Ist(expiryDate);

  const diffMs = expiryUtc.getTime() - snapshotUtc.getTime();
  if (diffMs <= 0) {
    throw new Error(
      `Option chain snapshot (${snapshotUtc.toISOString()}) is at or past expiry (${expiryDate} 15:30 IST)`,
    );
  }

  const calendarDays = diffMs / MS_PER_DAY;
  const timeToExpiryYears = calendarDays / DAYS_PER_YEAR;

  return {
    timeToExpiryYears,
    calendarDays,
    snapshotUtc,
    expiryUtc,
  };
}
