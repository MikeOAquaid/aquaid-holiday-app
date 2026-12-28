import { BANK_HOLIDAY_DATES, bankHolidayName } from "./bank-holidays";

export type DayPortion = "full" | "am" | "pm";

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export function weekdayUtc(iso: string): number {
  return parseIsoDate(iso).getUTCDay();
}

export function isWeekend(iso: string): boolean {
  const day = weekdayUtc(iso);
  return day === 0 || day === 6;
}

export function isBankHoliday(iso: string): boolean {
  return BANK_HOLIDAY_DATES.has(iso);
}

export function isWorkingDay(iso: string): boolean {
  return !isWeekend(iso) && !isBankHoliday(iso);
}

export const DEFAULT_HOLIDAY_YEAR = 2027;
export const HOLIDAY_YEARS = [2027, 2028] as const;

export function holidayYearOf(iso: string): number {
  return Number(iso.slice(0, 4));
}

export function isSupportedHolidayYear(year: number): boolean {
  return year === 2027 || year === 2028;
}

export function parseHolidayYear(raw: string | null | undefined, fallback = DEFAULT_HOLIDAY_YEAR): number {
  const year = Number(raw ?? fallback);
  return isSupportedHolidayYear(year) ? year : fallback;
}

export function countWorkingDays(start: string, end: string, portion: DayPortion): number {
  if (portion !== "full" && start !== end) {
    throw new Error("Half days can only be booked for a single date.");
  }
  const working = eachDate(start, end).filter(isWorkingDay);
  if (working.length === 0) return 0;
  if (portion !== "full") return 0.5;
  return working.length;
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function formatUkDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatUkDateShort(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function monthLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function nonWorkingReason(iso: string): string | null {
  const bank = bankHolidayName(iso);
  if (bank) return bank;
  if (isWeekend(iso)) return "Weekend";
  return null;
}

export function datesCoveredByLeave(
  start: string,
  end: string | null,
  ongoing: boolean,
  rangeStart: string,
  rangeEnd: string,
): string[] {
  const effectiveEnd = ongoing || !end ? rangeEnd : end;
  const from = start > rangeStart ? start : rangeStart;
  const to = effectiveEnd < rangeEnd ? effectiveEnd : rangeEnd;
  if (from > to) return [];
  return eachDate(from, to);
}
