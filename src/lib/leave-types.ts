import { sql } from "./db";
import { HttpError } from "./errors";
import type { LeaveType } from "./types";

type TypeRow = {
  id: number;
  name: string;
  counts_against_allowance: boolean;
  active: boolean;
  is_default: boolean;
};

function mapType(row: TypeRow): LeaveType {
  return {
    id: row.id,
    name: row.name,
    countsAgainstAllowance: Boolean(row.counts_against_allowance),
    active: Boolean(row.active),
    isDefault: Boolean(row.is_default),
  };
}

export async function listLeaveTypes(includeInactive = false): Promise<LeaveType[]> {
  const rows = await sql<TypeRow>(
    `select id, name, counts_against_allowance, active, is_default
     from leave_types
     where ($1::boolean = true or active = true)
     order by is_default desc, name`,
    [includeInactive],
  );
  return rows.map(mapType);
}

export async function getLeaveType(id: number): Promise<LeaveType | null> {
  const rows = await sql<TypeRow>(
    "select id, name, counts_against_allowance, active, is_default from leave_types where id = $1",
    [id],
  );
  return rows[0] ? mapType(rows[0]) : null;
}

export async function getDefaultLeaveType(): Promise<LeaveType> {
  const rows = await sql<TypeRow>(
    `select id, name, counts_against_allowance, active, is_default
     from leave_types
     where is_default = true
     order by id
     limit 1`,
  );
  if (rows[0]) return mapType(rows[0]);
  const fallback = await sql<TypeRow>(
    `select id, name, counts_against_allowance, active, is_default
     from leave_types where lower(name) = 'annual leave' limit 1`,
  );
  if (!fallback[0]) throw new Error("Annual leave type is missing.");
  return mapType(fallback[0]);
}

export async function findLeaveTypeByName(name: string): Promise<LeaveType | null> {
  const rows = await sql<TypeRow>(
    `select id, name, counts_against_allowance, active, is_default
     from leave_types where lower(name) = lower($1) limit 1`,
    [name.trim()],
  );
  return rows[0] ? mapType(rows[0]) : null;
}

export async function resolveLeaveType(input: {
  leaveTypeId?: number | null;
  allowInactiveId?: number | null;
}): Promise<LeaveType> {
  if (input.leaveTypeId) {
    const type = await getLeaveType(input.leaveTypeId);
    if (!type) throw new Error("Choose a leave type.");
    if (!type.active && type.id !== input.allowInactiveId) {
      throw new Error("That leave type is no longer active.");
    }
    return type;
  }
  return getDefaultLeaveType();
}

export function absenceTypeForLeave(type: LeaveType): "holiday" | "appointment" {
  return type.name.toLowerCase().includes("appointment") ? "appointment" : "holiday";
}

export async function createLeaveType(name: string, countsAgainstAllowance: boolean): Promise<LeaveType> {
  const trimmed = name.trim().replaceAll(/\s+/g, " ");
  if (trimmed.length < 2) throw new Error("Enter a leave type name.");
  if (trimmed.length > 80) throw new Error("Leave type names must be 80 characters or fewer.");
  const existing = await findLeaveTypeByName(trimmed);
  if (existing) {
    if (!existing.active) {
      await sql(
        "update leave_types set active = true, name = $2, counts_against_allowance = $3 where id = $1",
        [existing.id, trimmed, countsAgainstAllowance],
      );
      const revived = await getLeaveType(existing.id);
      if (!revived) throw new Error("Could not restore that leave type.");
      return revived;
    }
    throw new HttpError("That leave type already exists.", 409);
  }
  const inserted = await sql<TypeRow>(
    `insert into leave_types (name, counts_against_allowance, active, is_default)
     values ($1, $2, true, false)
     returning id, name, counts_against_allowance, active, is_default`,
    [trimmed, countsAgainstAllowance],
  );
  return mapType(inserted[0]);
}

export async function setLeaveTypeActive(id: number, active: boolean): Promise<LeaveType> {
  const existing = await getLeaveType(id);
  if (!existing) throw new HttpError("Leave type not found.", 404);
  if (!active && existing.isDefault) {
    throw new Error("Annual leave must stay available as the default leave type.");
  }
  await sql("update leave_types set active = $2 where id = $1", [id, active]);
  const updated = await getLeaveType(id);
  if (!updated) throw new Error("Could not update that leave type.");
  return updated;
}
