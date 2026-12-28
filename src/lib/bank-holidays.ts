export type BankHoliday = { date: string; name: string; region?: "england-wales" | "scotland" };

/** England & Wales bank holidays from GOV.UK for the 2027 and 2028 holiday years. */
export const BANK_HOLIDAYS: BankHoliday[] = [
  { date: "2027-01-01", name: "New Year's Day", region: "england-wales" },
  { date: "2027-03-26", name: "Good Friday", region: "england-wales" },
  { date: "2027-03-29", name: "Easter Monday", region: "england-wales" },
  { date: "2027-05-03", name: "Early May bank holiday", region: "england-wales" },
  { date: "2027-05-31", name: "Spring bank holiday", region: "england-wales" },
  { date: "2027-08-30", name: "Summer bank holiday", region: "england-wales" },
  { date: "2027-12-27", name: "Christmas Day (substitute)", region: "england-wales" },
  { date: "2027-12-28", name: "Boxing Day (substitute)", region: "england-wales" },
  { date: "2028-01-03", name: "New Year's Day (substitute)", region: "england-wales" },
  { date: "2028-04-14", name: "Good Friday", region: "england-wales" },
  { date: "2028-04-17", name: "Easter Monday", region: "england-wales" },
  { date: "2028-05-01", name: "Early May bank holiday", region: "england-wales" },
  { date: "2028-05-29", name: "Spring bank holiday", region: "england-wales" },
  { date: "2028-08-28", name: "Summer bank holiday", region: "england-wales" },
  { date: "2028-12-25", name: "Christmas Day", region: "england-wales" },
  { date: "2028-12-26", name: "Boxing Day", region: "england-wales" },
];

/** Scotland-only dates stored alongside England & Wales holidays. */
export const SCOTLAND_BANK_HOLIDAYS: BankHoliday[] = [
  { date: "2027-01-04", name: "2nd January (substitute)", region: "scotland" },
  { date: "2027-08-02", name: "Summer bank holiday", region: "scotland" },
  { date: "2027-11-30", name: "St Andrew's Day", region: "scotland" },
  { date: "2028-01-04", name: "2nd January (substitute)", region: "scotland" },
  { date: "2028-08-07", name: "Summer bank holiday", region: "scotland" },
  { date: "2028-11-30", name: "St Andrew's Day", region: "scotland" },
];

export const BANK_HOLIDAY_DATES = new Set(BANK_HOLIDAYS.map((h) => h.date));

export function bankHolidayName(date: string): string | null {
  return BANK_HOLIDAYS.find((h) => h.date === date)?.name ?? null;
}
