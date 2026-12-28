export type BankHoliday = { date: string; name: string };

/** England & Wales bank holidays from GOV.UK for the 2026 and 2027 holiday years. */
export const BANK_HOLIDAYS: BankHoliday[] = [
  { date: "2026-01-01", name: "New Year's Day" },
  { date: "2026-04-03", name: "Good Friday" },
  { date: "2026-04-06", name: "Easter Monday" },
  { date: "2026-05-04", name: "Early May bank holiday" },
  { date: "2026-05-25", name: "Spring bank holiday" },
  { date: "2026-08-31", name: "Summer bank holiday" },
  { date: "2026-12-25", name: "Christmas Day" },
  { date: "2026-12-28", name: "Boxing Day (substitute)" },
  { date: "2027-01-01", name: "New Year's Day" },
  { date: "2027-03-26", name: "Good Friday" },
  { date: "2027-03-29", name: "Easter Monday" },
  { date: "2027-05-03", name: "Early May bank holiday" },
  { date: "2027-05-31", name: "Spring bank holiday" },
  { date: "2027-08-30", name: "Summer bank holiday" },
  { date: "2027-12-27", name: "Christmas Day (substitute)" },
  { date: "2027-12-28", name: "Boxing Day (substitute)" },
];

export const BANK_HOLIDAY_DATES = new Set(BANK_HOLIDAYS.map((h) => h.date));

export function bankHolidayName(date: string): string | null {
  return BANK_HOLIDAYS.find((h) => h.date === date)?.name ?? null;
}
