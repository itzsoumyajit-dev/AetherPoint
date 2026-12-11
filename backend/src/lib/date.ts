export const DAILY_STARTING_POINTS = 20;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

/**
 * Returns today's calendar date in YYYY-MM-DD format using server local time.
 */
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a UTC-midnight Date suitable for Prisma @db.Date columns.
 */
export function parseDateOnly(dateStr?: string): { date: Date; iso: string } {
  const iso = dateStr && DATE_REGEX.test(dateStr) ? dateStr : getTodayDateString();
  const [y, m, d] = iso.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    throw new Error(`Invalid date value: ${iso}`);
  }
  return { date: parsed, iso };
}

/**
 * Formats a UTC Date from Prisma @db.Date into YYYY-MM-DD.
 */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Parses YYYY-MM into inclusive UTC start and exclusive UTC end Date bounds.
 */
export function getMonthBounds(monthStr?: string): {
  month: string;
  start: Date;
  end: Date;
  daysInMonth: number;
} {
  const fallback = getTodayDateString().slice(0, 7);
  const month = monthStr && MONTH_REGEX.test(monthStr) ? monthStr : fallback;
  const [y, m] = month.split('-').map(Number);
  if (m < 1 || m > 12) {
    throw new Error(`Invalid month value: ${month}`);
  }
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { month, start, end, daysInMonth };
}

/**
 * Returns a 7-day range ending on `endDateStr` (inclusive).
 */
export function getTrailingDaysBounds(endDateStr: string, days: number): { start: Date; endInclusive: Date } {
  const { date: endInclusive } = parseDateOnly(endDateStr);
  const start = new Date(endInclusive);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { start, endInclusive };
}
