import { sicknessOwnerBranchId, userBranchId } from "./access";
import { assertManagerBranchAccess } from "./holidays";
import { sql } from "./db";
import { HttpError } from "./errors";
import { holidayYearOf, isSupportedHolidayYear, type DayPortion } from "./calendar";
import { fitNoteRequired } from "./policy";
import { resolveSicknessType } from "./sickness-types";
import type { SessionUser, SicknessCategory, SicknessRecord } from "./types";
import { isManagerRole } from "./types";

type SicknessRow = {
  id: number;
  user_id: number;
  user_name: string;
  department_name: string;
  branch_id: number;
  branch_name: string;
  start_date: string;
  end_date: string | null;
  ongoing: boolean;
  portion: DayPortion;
  category: SicknessCategory;
  sickness_type_id: number;
  notes: string | null;
  fit_note: boolean;
  self_certification: boolean;
  return_to_work: boolean;
  created_at: string;
  updated_at: string;
};

const SELECT = `
  select s.id, s.user_id, u.name as user_name, d.name as department_name,
         u.branch_id, b.name as branch_name,
         s.start_date::text as start_date, s.end_date::text as end_date, s.ongoing,
         s.portion, coalesce(st.name, s.category) as category, s.sickness_type_id,
         s.notes, s.fit_note, s.self_certification, s.return_to_work,
         s.created_at::text as created_at, s.updated_at::text as updated_at
  from sickness_records s
  join users u on u.id = s.user_id
  join departments d on d.id = u.department_id
  join branches b on b.id = u.branch_id
  left join sickness_types st on st.id = s.sickness_type_id
`;

function mapRow(row: SicknessRow): SicknessRecord {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    departmentName: row.department_name,
    branchId: row.branch_id,
    branchName: row.branch_name,
    startDate: row.start_date,
    endDate: row.end_date,
    ongoing: row.ongoing,
    portion: row.portion,
    category: row.category,
    sicknessTypeId: row.sickness_type_id,
    notes: row.notes,
    fitNote: row.fit_note,
    selfCertification: row.self_certification,
    returnToWork: row.return_to_work,
    fitNoteRequired: fitNoteRequired(row.start_date, row.end_date, row.ongoing),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listSickness(branchId: number | null, year?: number, onlyUserId?: number): Promise<SicknessRecord[]> {
  const rows = year
    ? await sql<SicknessRow>(
        `${SELECT}
         where ($1::int is null or u.branch_id = $1)
           and (extract(year from s.start_date) = $2 or s.ongoing = true)
           and ($3::int is null or s.user_id = $3)
         order by s.ongoing desc, s.start_date desc, s.id desc`,
        [branchId, year, onlyUserId ?? null],
      )
    : await sql<SicknessRow>(
        `${SELECT}
         where ($1::int is null or u.branch_id = $1)
           and ($2::int is null or s.user_id = $2)
         order by s.ongoing desc, s.start_date desc, s.id desc`,
        [branchId, onlyUserId ?? null],
      );
  return rows.map(mapRow);
}

export async function listSicknessVisibleTo(
  user: SessionUser,
  year?: number,
  branchId: number | null = user.branchId,
): Promise<SicknessRecord[]> {
  if (isManagerRole(user.role)) return listSickness(branchId, year);
  return listSickness(user.branchId, year, user.id);
}

export async function getSickness(id: number): Promise<SicknessRecord | null> {
  const rows = await sql<SicknessRow>(`${SELECT} where s.id = $1`, [id]);
  return rows[0] ? mapRow(rows[0]) : null;
}

function validateSicknessInput(input: {
  startDate: string;
  endDate?: string | null;
  ongoing: boolean;
  portion: DayPortion;
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) throw new Error("Enter a valid start date.");
  if (!isSupportedHolidayYear(holidayYearOf(input.startDate))) {
    throw new Error("Sickness dates must sit in 2027 or 2028.");
  }
  if (!input.ongoing) {
    if (!input.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
      throw new Error("Enter an end date, or mark the absence as ongoing.");
    }
    if (input.endDate < input.startDate) throw new Error("The end date must be on or after the start date.");
  }
  if (input.portion !== "full" && !input.ongoing && input.endDate !== input.startDate) {
    throw new Error("Half-day sickness must use a single date.");
  }
}

export async function createSickness(
  manager: SessionUser,
  input: {
    userId: number;
    startDate: string;
    endDate?: string | null;
    ongoing: boolean;
    portion: DayPortion;
    category?: SicknessCategory;
    sicknessTypeId?: number;
    notes?: string;
    fitNote: boolean;
    selfCertification: boolean;
    returnToWork: boolean;
  },
): Promise<SicknessRecord> {
  validateSicknessInput(input);
  const type = await resolveSicknessType({
    sicknessTypeId: input.sicknessTypeId,
    category: input.category,
  });
  const staff = await sql<{ id: number; branch_id: number }>(
    "select id, branch_id from users where id = $1 and active = true",
    [input.userId],
  );
  if (!staff[0]) throw new Error("Staff member not found.");
  assertManagerBranchAccess(manager, staff[0].branch_id);
  const inserted = await sql<{ id: number }>(
    `insert into sickness_records
      (user_id, start_date, end_date, ongoing, portion, category, sickness_type_id, notes, fit_note, self_certification, return_to_work, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     returning id`,
    [
      input.userId,
      input.startDate,
      input.ongoing ? null : input.endDate,
      input.ongoing,
      input.portion,
      type.name,
      type.id,
      input.notes?.trim() || null,
      input.fitNote,
      input.selfCertification,
      input.returnToWork,
      manager.id,
    ],
  );
  const created = await getSickness(inserted[0].id);
  if (!created) throw new Error("Could not save the sickness record.");
  return created;
}

export async function updateSickness(
  manager: SessionUser,
  id: number,
  input: {
    startDate: string;
    endDate?: string | null;
    ongoing: boolean;
    portion: DayPortion;
    category?: SicknessCategory;
    sicknessTypeId?: number;
    notes?: string;
    fitNote: boolean;
    selfCertification: boolean;
    returnToWork: boolean;
  },
): Promise<SicknessRecord> {
  validateSicknessInput(input);
  const existing = await getSickness(id);
  if (!existing) throw new Error("Sickness record not found.");
  const ownerBranchId = await sicknessOwnerBranchId(id);
  if (ownerBranchId == null) throw new Error("Sickness record not found.");
  assertManagerBranchAccess(manager, ownerBranchId);
  const type = await resolveSicknessType({
    sicknessTypeId: input.sicknessTypeId ?? existing.sicknessTypeId,
    category: input.category,
    allowInactiveId: existing.sicknessTypeId,
  });
  await sql(
    `update sickness_records
     set start_date = $2, end_date = $3, ongoing = $4, portion = $5, category = $6, sickness_type_id = $7,
         notes = $8, fit_note = $9, self_certification = $10, return_to_work = $11, updated_at = now()
     where id = $1`,
    [
      id,
      input.startDate,
      input.ongoing ? null : input.endDate,
      input.ongoing,
      input.portion,
      type.name,
      type.id,
      input.notes?.trim() || null,
      input.fitNote,
      input.selfCertification,
      input.returnToWork,
    ],
  );
  const updated = await getSickness(id);
  if (!updated) throw new Error("Could not update the sickness record.");
  return updated;
}

export async function deleteSickness(manager: SessionUser, id: number): Promise<void> {
  const existing = await getSickness(id);
  if (!existing) throw new Error("Sickness record not found.");
  const ownerBranchId = await sicknessOwnerBranchId(id);
  if (ownerBranchId == null) throw new Error("Sickness record not found.");
  assertManagerBranchAccess(manager, ownerBranchId);
  await sql("delete from sickness_records where id = $1", [id]);
}

export async function assertSicknessAccess(actor: SessionUser, recordId: number): Promise<void> {
  const ownerBranchId = await sicknessOwnerBranchId(recordId);
  if (ownerBranchId == null) throw new HttpError("Sickness record not found.", 404);
  assertManagerBranchAccess(actor, ownerBranchId);
}

export async function assertStaffAccess(actor: SessionUser, staffId: number): Promise<number> {
  const branchId = await userBranchId(staffId);
  if (branchId == null) throw new HttpError("Staff member not found.", 404);
  assertManagerBranchAccess(actor, branchId);
  return branchId;
}

export function sicknessCoversDate(record: SicknessRecord, date: string, today: string): boolean {
  const end = record.ongoing || !record.endDate ? (today > date ? today : date) : record.endDate;
  const effectiveEnd = record.ongoing || !record.endDate ? "9999-12-31" : record.endDate;
  return record.startDate <= date && effectiveEnd >= date && end >= record.startDate;
}
