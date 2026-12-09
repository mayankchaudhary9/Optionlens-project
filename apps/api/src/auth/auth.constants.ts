import type { CookieOptions } from 'express';

export const AUTH_COOKIE_NAME = 'optionlens_token';

const DURATION_UNITS_IN_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 60 * 60 * 24,
  w: 60 * 60 * 24 * 7,
};

/**
 * Parses duration strings like "1d", "12h", "30m", or numeric seconds into seconds.
 */
export function parseDurationToSeconds(
  raw: string | undefined,
  fallbackSeconds: number,
): number {
  if (!raw) {
    return fallbackSeconds;
  }

  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    return parsed > 0 ? parsed : fallbackSeconds;
  }

  const match = /^(\d+)([smhdw])$/.exec(trimmed);
  if (!match) {
    return fallbackSeconds;
  }

  const amount = Number(match[1]);
  const unitSeconds = DURATION_UNITS_IN_SECONDS[match[2]];
  return amount > 0 && unitSeconds ? amount * unitSeconds : fallbackSeconds;
}

/**
 * Builds cookie flags shared across login/signup and logout.
 */
export function getAuthCookieOptions(
  isProduction: boolean,
  maxAgeMs?: number,
): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}
