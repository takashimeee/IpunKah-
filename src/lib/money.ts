export type ParseMoneyResult =
  | { ok: true; centavos: number }
  | { ok: false; error: string };

const MONEY_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Parse a peso string into whole centavos.
 * Rejects empty, negative, non-numeric input, and more than 2 decimal places.
 */
export function parsePesosToCentavos(raw: string): ParseMoneyResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'Enter an amount.' };
  }
  if (trimmed.startsWith('-')) {
    return { ok: false, error: 'Amount cannot be negative.' };
  }
  if (!MONEY_PATTERN.test(trimmed)) {
    const dotParts = trimmed.split('.');
    if (dotParts.length === 2 && /^\d+$/.test(dotParts[0]) && /^\d{3,}$/.test(dotParts[1])) {
      return { ok: false, error: 'Use at most 2 decimal places.' };
    }
    return { ok: false, error: 'Enter a valid non-negative number (e.g. 150 or 166.67).' };
  }

  const [whole, frac = ''] = trimmed.split('.');
  const centavos = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos)) {
    return { ok: false, error: 'Amount is too large.' };
  }

  return { ok: true, centavos };
}

/**
 * Format whole centavos as Philippine peso string (e.g. ₱1,234.56).
 */
export function formatCentavos(centavos: number): string {
  const rounded = Math.round(centavos);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const pesos = Math.floor(abs / 100);
  const dec = String(abs % 100).padStart(2, '0');
  return `${sign}₱${pesos.toLocaleString('en-US')}.${dec}`;
}

/**
 * Format whole centavos for plain numeric input editing (no currency symbol or commas).
 */
export function centavosToInputString(centavos: number): string {
  const abs = Math.max(0, Math.round(centavos));
  const pesos = Math.floor(abs / 100);
  const dec = abs % 100;
  return dec === 0 ? String(pesos) : `${pesos}.${String(dec).padStart(2, '0')}`;
}

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const match = ISO_DATE_PATTERN.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function isValidLocalDateISO(iso: string): boolean {
  return parseIsoParts(iso) !== null;
}

export function formatLocalDateISO(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayLocalISO(now: Date = new Date()): string {
  return formatLocalDateISO(now);
}

export const TEST_TODAY_STORAGE_KEY = 'ipunka_test_today';

function isLocalhostHostname(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  );
}

/**
 * Single date entry point for the app.
 * Always builds YYYY-MM-DD from the device's local getFullYear/getMonth/getDate
 * (never toISOString()). Allows a test override ONLY when running on localhost.
 */
export function today(now: Date = new Date()): string {
  if (typeof window !== 'undefined' && isLocalhostHostname(window.location.hostname)) {
    try {
      const fromGlobal = (window as unknown as Record<string, unknown>)
        .__IPUNKA_TEST_TODAY__;
      if (typeof fromGlobal === 'string' && isValidLocalDateISO(fromGlobal)) {
        return fromGlobal;
      }
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('__today');
      if (fromQuery && isValidLocalDateISO(fromQuery)) {
        return fromQuery;
      }
      const fromStorage = window.localStorage.getItem(TEST_TODAY_STORAGE_KEY);
      if (fromStorage && isValidLocalDateISO(fromStorage)) {
        return fromStorage;
      }
    } catch {
      // Fall through to real local date if storage or URL access is blocked
    }
  }
  return formatLocalDateISO(now);
}

export function addDaysLocalISO(dateIso: string, days: number): string {
  const parts = parseIsoParts(dateIso);
  if (!parts) {
    throw new Error(`Invalid local date: ${dateIso}`);
  }
  const shifted = new Date(parts.year, parts.month - 1, parts.day + days);
  return formatLocalDateISO(shifted);
}

/**
 * Calendar-day difference (toIso - fromIso) using local calendar dates.
 */
export function diffCalendarDays(fromIso: string, toIso: string): number {
  const from = parseIsoParts(fromIso);
  const to = parseIsoParts(toIso);
  if (!from || !to) {
    throw new Error(`Invalid local date range: ${fromIso} -> ${toIso}`);
  }
  const fromUtc = Date.UTC(from.year, from.month - 1, from.day);
  const toUtc = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toUtc - fromUtc) / MS_PER_DAY);
}
