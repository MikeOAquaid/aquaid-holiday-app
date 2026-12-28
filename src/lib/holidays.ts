import { assertSameBranch, holidayOwnerBranchId } from "./access";
import { sql } from "./db";
import { HttpError } from "./errors";
import {
  countWorkingDays,
  datesCoveredByLeave,
  eachDate,
  holidayYearOf,
  isSupportedHolidayYear,
  isWorkingDay,
  rangesOverlap,
  type DayPortion,
} from "./calendar";
import {
  POLICY_NOTE,
  entitlementFromStartDate,
  julyCapWarning,
  julyWorkingDays,
  noticeWarning,
  todayIso,
  type AbsenceType,
} from "./policy";
import type {
  Allowance,
  ClashDay,
  ClashPerson,
  ClashReport,
  HolidayRequest,
  HolidayStatus,
  PolicyWarnings,
  SessionUser,
} from "./types";

type HolidayRow = {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  department_id: number;
  department_name: string;
  branch_id: number;
  branch_name: string;
  start_date: string;
  end_date: string;
  portion: DayPortion;
  absence_type: AbsenceType;
  note: string | null;
  status: HolidayStatus;
  working_days: string | number;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const HOLIDAY_SELECT = `
  select h.id, h.user_id, u.name as user_name, u.email as user_email,
         u.department_id, d.name as department_name, u.branch_id, b.name as branch_name,
         h.start_date::text as start_date, h.end_date::text as end_date,
         h.portion, h.absence_type, h.note, h.status, h.working_days, h.review_note,
         h.reviewed_at::text as reviewed_at, h.created_at::text as created_at
  from holiday_requests h
  join users u on u.id = h.user_id
  join departments d on d.id = u.department_id
  join branches b on b.id = u.branch_id
`;

export function mapHoliday(row: HolidayRow): HolidayRequest {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    departmentId: row.department_id,
    departmentName: row.department_name,
    branchId: row.branch_id,
    branchName: row.branch_name,
    startDate: row.start_date,
    endDate: row.end_date,
    portion: row.portion,
    absenceType: row.absence_type === "appointment" ? "appointment" : "holiday",
    note: row.note,
    status: row.status,
    workingDays: Number(row.working_days),
    reviewNote: row.review_note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  };
}

export async function listHolidaysForUser(userId: number, year?: number): Promise<HolidayRequest[]> {
  const rows = year
    ? await sql<HolidayRow>(
        `${HOLIDAY_SELECT}
         where h.user_id = $1
           and extract(year from h.start_date) = $2
         order by h.start_date desc, h.id desc`,
        [userId, year],
      )
    : await sql<HolidayRow>(`${HOLIDAY_SELECT} where h.user_id = $1 order by h.start_date desc, h.id desc`, [
        userId,
      ]);
  return rows.map(mapHoliday);
}

export async function getHoliday(id: number): Promise<HolidayRequest | null> {
  const rows = await sql<HolidayRow>(`${HOLIDAY_SELECT} where h.id = $1`, [id]);
  return rows[0] ? mapHoliday(rows[0]) : null;
}

export async function allowanceFor(user: SessionUser, year: number): Promise<Allowance> {
  const tier = entitlementFromStartDate(user.startDate, year, user.entitlementOverride);
  const rows = await sql<{ status: HolidayStatus; working_days: string | number }>(
    `select status, working_days from holiday_requests
     where user_id = $1 and extract(year from start_date) = $2
       and status in ('approved', 'pending')`,
    [user.id, year],
  );
  const approved = rows
    .filter((r) => r.status === "approved")
    .reduce((sum, r) => sum + Number(r.working_days), 0);
  const pending = rows
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + Number(r.working_days), 0);
  return {
    year,
    entitlement: tier.allowance,
    approved,
    pending,
    remaining: Number((tier.allowance - approved - pending).toFixed(1)),
    startDate: user.startDate,
    serviceTier: tier.tierLabel,
    calculatedDays: tier.calculatedDays,
    overrideDays: tier.overrideDays,
    policyNote: POLICY_NOTE,
  };
}

export async function julyDaysForUser(
  userId: number,
  year: number,
  extra?: { startDate: string; endDate: string; portion: DayPortion; excludeId?: number },
): Promise<number> {
  const rows = await sql<{
    id: number;
    start_date: string;
    end_date: string;
    portion: DayPortion;
  }>(
    `select id, start_date::text as start_date, end_date::text as end_date, portion
     from holiday_requests
     where user_id = $1 and status in ('pending', 'approved')
       and extract(year from start_date) = $2`,
    [userId, year],
  );
  let total = 0;
  for (const row of rows) {
    if (extra?.excludeId && row.id === extra.excludeId) continue;
    total += julyWorkingDays(row.start_date, row.end_date, row.portion, year);
  }
  if (extra) total += julyWorkingDays(extra.startDate, extra.endDate, extra.portion, year);
  return Number(total.toFixed(1));
}

export async function policyWarningsFor(
  holiday: Pick<HolidayRequest, "userId" | "startDate" | "endDate" | "portion" | "absenceType" | "createdAt" | "id">,
  requestedOn?: string,
): Promise<PolicyWarnings> {
  const year = holidayYearOf(holiday.startDate);
  const requested = (requestedOn ?? holiday.createdAt).slice(0, 10);
  const julyDays = await julyDaysForUser(holiday.userId, year, {
    startDate: holiday.startDate,
    endDate: holiday.endDate,
    portion: holiday.portion,
    excludeId: holiday.id,
  });
  return {
    notice: noticeWarning(holiday.startDate, requested, holiday.absenceType),
    july: julyCapWarning(julyDays),
    julyDays,
  };
}

export async function previewPolicyWarnings(
  user: SessionUser,
  input: { startDate: string; endDate: string; portion: DayPortion; absenceType: AbsenceType },
): Promise<PolicyWarnings> {
  const year = holidayYearOf(input.startDate);
  const julyDays = await julyDaysForUser(user.id, year, input);
  return {
    notice: noticeWarning(input.startDate, todayIso(), input.absenceType),
    july: julyCapWarning(julyDays),
    julyDays,
  };
}

export async function createHolidayRequest(
  user: SessionUser,
  input: { startDate: string; endDate: string; portion: DayPortion; absenceType?: AbsenceType; note?: string },
): Promise<HolidayRequest & { warnings: PolicyWarnings }> {
  const startDate = input.startDate;
  const endDate = input.endDate;
  const portion = input.portion;
  const absenceType = input.absenceType === "appointment" ? "appointment" : "holiday";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new Error("Enter valid start and end dates.");
  }
  if (endDate < startDate) throw new Error("The end date must be on or after the start date.");
  const year = holidayYearOf(startDate);
  if (year !== holidayYearOf(endDate) || !isSupportedHolidayYear(year)) {
    throw new Error("Holiday requests must sit within the 2026 or 2027 holiday year.");
  }
  if (portion !== "full" && startDate !== endDate) {
    throw new Error("Half-day bookings must use the same start and end date.");
  }
  const workingDays = countWorkingDays(startDate, endDate, portion);
  if (workingDays <= 0) {
    throw new Error("That range has no working days once weekends and bank holidays are removed.");
  }

  const overlaps = await sql<{ id: number }>(
    `select id from holiday_requests
     where user_id = $1 and status in ('pending', 'approved')
       and start_date <= $3 and end_date >= $2
     limit 1`,
    [user.id, startDate, endDate],
  );
  if (overlaps[0]) throw new Error("You already have a pending or approved holiday on those dates.");

  const allowance = await allowanceFor(user, year);
  if (workingDays > allowance.remaining) {
    throw new Error(
      `This request needs ${workingDays} day(s) but only ${allowance.remaining} remain for ${year}.`,
    );
  }

  const inserted = await sql<{ id: number }>(
    `insert into holiday_requests (user_id, start_date, end_date, portion, absence_type, note, status, working_days)
     values ($1, $2, $3, $4, $5, $6, 'pending', $7)
     returning id`,
    [user.id, startDate, endDate, portion, absenceType, input.note?.trim() || null, workingDays],
  );
  const created = await getHoliday(inserted[0].id);
  if (!created) throw new Error("Could not save the holiday request.");
  return { ...created, warnings: await policyWarningsFor(created) };
}

export async function cancelHolidayRequest(user: SessionUser, id: number): Promise<void> {
  const holiday = await getHoliday(id);
  if (!holiday || holiday.userId !== user.id) throw new Error("Holiday request not found.");
  if (holiday.status !== "pending") throw new Error("Only pending requests can be cancelled.");
  await sql(`update holiday_requests set status = 'cancelled' where id = $1`, [id]);
}

export async function listPendingApprovals(
  branchId: number | null,
): Promise<Array<HolidayRequest & { clash: ClashReport; warnings: PolicyWarnings }>> {
  const rows = await sql<HolidayRow>(
    `${HOLIDAY_SELECT}
     where ($1::int is null or u.branch_id = $1) and h.status = 'pending'
     order by h.start_date, h.id`,
    [branchId],
  );
  const holidays = rows.map(mapHoliday);
  const withClash = [];
  for (const holiday of holidays) {
    withClash.push({
      ...holiday,
      clash: await clashReportFor(holiday),
      warnings: await policyWarningsFor(holiday),
    });
  }
  return withClash;
}

export async function clashReportFor(holiday: HolidayRequest): Promise<ClashReport> {
  const dept = await sql<{ max_off_at_once: number; name: string }>(
    `select max_off_at_once, name from departments where id = $1`,
    [holiday.departmentId],
  );
  const maxOff = Number(dept[0]?.max_off_at_once ?? 1);
  const others = await sql<HolidayRow>(
    `${HOLIDAY_SELECT}
     where u.department_id = $1
       and h.user_id <> $2
       and h.status in ('pending', 'approved')
       and h.start_date <= $4 and h.end_date >= $3`,
    [holiday.departmentId, holiday.userId, holiday.startDate, holiday.endDate],
  );
  const overlappingPeople: ClashPerson[] = others.map((row) => ({
    userId: row.user_id,
    name: row.user_name,
    status: row.status as "approved" | "pending",
    startDate: row.start_date,
    endDate: row.end_date,
    portion: row.portion,
  }));

  const days: ClashDay[] = [];
  for (const date of eachDate(holiday.startDate, holiday.endDate).filter(isWorkingDay)) {
    const people: ClashPerson[] = [
      {
        userId: holiday.userId,
        name: holiday.userName,
        status: holiday.status === "approved" ? "approved" : "pending",
        startDate: holiday.startDate,
        endDate: holiday.endDate,
        portion: holiday.portion,
      },
    ];
    for (const other of others) {
      if (rangesOverlap(date, date, other.start_date, other.end_date)) {
        people.push({
          userId: other.user_id,
          name: other.user_name,
          status: other.status as "approved" | "pending",
          startDate: other.start_date,
          endDate: other.end_date,
          portion: other.portion,
        });
      }
    }
    days.push({
      date,
      peopleOff: people.length,
      maxOff,
      exceedsLimit: people.length > maxOff,
      people,
    });
  }

  return {
    departmentId: holiday.departmentId,
    departmentName: dept[0]?.name ?? holiday.departmentName,
    maxOffAtOnce: maxOff,
    hasOverlap: overlappingPeople.length > 0,
    wouldExceedLimit: days.some((d) => d.exceedsLimit),
    overlappingPeople,
    days,
  };
}

export async function reviewHoliday(
  manager: SessionUser,
  id: number,
  decision: "approved" | "declined",
  note?: string,
): Promise<HolidayRequest> {
  const holiday = await getHoliday(id);
  if (!holiday) throw new Error("Holiday request not found.");
  const ownerBranchId = await holidayOwnerBranchId(id);
  if (ownerBranchId == null) throw new Error("Holiday request not found.");
  assertSameBranch(manager, ownerBranchId);
  if (holiday.status !== "pending") throw new Error("Only pending requests can be reviewed.");
  await sql(
    `update holiday_requests
     set status = $2, reviewed_by = $3, review_note = $4, reviewed_at = now()
     where id = $1`,
    [id, decision, manager.id, note?.trim() || null],
  );
  const updated = await getHoliday(id);
  if (!updated) throw new Error("Could not update the holiday request.");
  return updated;
}

export async function departmentApprovedCalendar(
  departmentId: number,
  year: number,
): Promise<HolidayRequest[]> {
  return departmentCalendar(departmentId, year, ["approved"]);
}

export async function departmentCalendar(
  departmentId: number,
  year: number,
  statuses: Array<"approved" | "pending"> = ["approved", "pending"],
  branchId?: number | null,
): Promise<HolidayRequest[]> {
  const rows = await sql<HolidayRow>(
    `${HOLIDAY_SELECT}
     where u.department_id = $1 and h.status = any($3::text[])
       and extract(year from h.start_date) = $2
       and ($4::int is null or u.branch_id = $4)
     order by h.start_date, u.name`,
    [departmentId, year, statuses, branchId ?? null],
  );
  return rows.map(mapHoliday);
}

export async function teamHolidays(
  branchId: number | null,
  year: number,
  departmentId?: number,
): Promise<HolidayRequest[]> {
  const rows = departmentId
    ? await sql<HolidayRow>(
        `${HOLIDAY_SELECT}
         where ($1::int is null or u.branch_id = $1) and u.department_id = $2
           and h.status in ('pending', 'approved')
           and extract(year from h.start_date) = $3
         order by h.start_date, u.name`,
        [branchId, departmentId, year],
      )
    : await sql<HolidayRow>(
        `${HOLIDAY_SELECT}
         where ($1::int is null or u.branch_id = $1)
           and h.status in ('pending', 'approved')
           and extract(year from h.start_date) = $2
         order by h.start_date, u.name`,
        [branchId, year],
      );
  return rows.map(mapHoliday);
}

export async function assertHolidayAccess(actor: SessionUser, holidayId: number): Promise<void> {
  const ownerBranchId = await holidayOwnerBranchId(holidayId);
  if (ownerBranchId == null) throw new HttpError("Holiday request not found.", 404);
  assertSameBranch(actor, ownerBranchId);
}

export function leaveCoversDate(holiday: HolidayRequest, date: string): boolean {
  return holiday.startDate <= date && holiday.endDate >= date;
}

export { datesCoveredByLeave };
