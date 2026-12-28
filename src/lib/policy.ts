import { countWorkingDays, eachDate, isWorkingDay, parseIsoDate, rangesOverlap, type DayPortion } from "./calendar";

export type AbsenceType = "holiday" | "appointment";

export type ServiceTier = {
  startDate: string | null;
  yearsAtYearEnd: number | null;
  tierLabel: string;
  calculatedDays: number;
  overrideDays: number | null;
  allowance: number;
};

export const POLICY_NOTE =
  "Holiday year runs 1 January to 31 December. Unused days cannot be carried over and are not paid in lieu. Policy V2.1.";

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function calendarDaysBetween(from: string, to: string): number {
  return Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / 86_400_000);
}

export function inclusiveCalendarDays(start: string, end: string): number {
  return calendarDaysBetween(start, end) + 1;
}

export function addYears(iso: string, years: number): string {
  const date = parseIsoDate(iso);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return date.toISOString().slice(0, 10);
}

export function serviceOnYearEnd(startDate: string, year: number): number {
  const yearEnd = `${year}-12-31`;
  if (startDate > yearEnd) return 0;
  let years = 0;
  while (addYears(startDate, years + 1) <= yearEnd) years += 1;
  return years;
}

export function entitlementFromStartDate(startDate: string | null, year: number, overrideDays?: number | null): ServiceTier {
  if (overrideDays != null && Number.isFinite(overrideDays)) {
    const calculated = startDate ? tierDays(startDate, year) : 22;
    return {
      startDate,
      yearsAtYearEnd: startDate ? serviceOnYearEnd(startDate, year) : null,
      tierLabel: startDate ? tierLabel(startDate, year) : "No start date",
      calculatedDays: calculated,
      overrideDays,
      allowance: overrideDays,
    };
  }
  if (!startDate) {
    return {
      startDate: null,
      yearsAtYearEnd: null,
      tierLabel: "No start date",
      calculatedDays: 22,
      overrideDays: null,
      allowance: 22,
    };
  }
  const days = tierDays(startDate, year);
  return {
    startDate,
    yearsAtYearEnd: serviceOnYearEnd(startDate, year),
    tierLabel: tierLabel(startDate, year),
    calculatedDays: days,
    overrideDays: null,
    allowance: days,
  };
}

function tierDays(startDate: string, year: number): number {
  const yearEnd = `${year}-12-31`;
  if (addYears(startDate, 10) <= yearEnd) return 25;
  if (addYears(startDate, 5) <= yearEnd) return 24;
  if (addYears(startDate, 3) <= yearEnd) return 23;
  return 22;
}

function tierLabel(startDate: string, year: number): string {
  const days = tierDays(startDate, year);
  if (days === 25) return "10+ years · 25 days";
  if (days === 24) return "5+ years · 24 days";
  if (days === 23) return "3+ years · 23 days";
  return "Under 3 years · 22 days";
}

export function noticeDaysRequired(absenceType: AbsenceType): number {
  return absenceType === "appointment" ? 7 : 28;
}

export function noticeWarning(
  startDate: string,
  requestedOn: string,
  absenceType: AbsenceType,
): string | null {
  const notice = calendarDaysBetween(requestedOn, startDate);
  const required = noticeDaysRequired(absenceType);
  if (notice >= required) return null;
  if (absenceType === "appointment") {
    return `Policy warning: Appointment / Personal Day requests need at least 1 week's (7 days') notice. This request has ${Math.max(notice, 0)} day(s). Managers can still approve.`;
  }
  return `Policy warning: Holiday requests need at least 4 weeks' (28 days') notice. This request has ${Math.max(notice, 0)} day(s). Managers can still approve.`;
}

export function julyWorkingDays(
  start: string,
  end: string,
  portion: DayPortion,
  year: number,
): number {
  const julyStart = `${year}-07-01`;
  const julyEnd = `${year}-07-31`;
  if (!rangesOverlap(start, end, julyStart, julyEnd)) return 0;
  const from = start > julyStart ? start : julyStart;
  const to = end < julyEnd ? end : julyEnd;
  if (start === end) return countWorkingDays(from, to, portion);
  return eachDate(from, to).filter(isWorkingDay).length;
}

export function julyCapWarning(totalJulyDays: number): string | null {
  if (totalJulyDays <= 5) return null;
  return `Policy warning: July holiday is capped at 5 days. This would take the July total to ${totalJulyDays} day(s). Managers can still approve.`;
}

export function fitNoteRequired(
  startDate: string,
  endDate: string | null,
  ongoing: boolean,
  asOf = todayIso(),
): boolean {
  const effectiveEnd = ongoing || !endDate ? asOf : endDate;
  if (effectiveEnd < startDate) return false;
  return inclusiveCalendarDays(startDate, effectiveEnd) > 7;
}

export function absenceTypeLabel(absenceType: AbsenceType): string {
  return absenceType === "appointment" ? "Appointment / Personal Day" : "Holiday";
}
