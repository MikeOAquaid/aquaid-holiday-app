import { sql } from "./db";
import { HttpError } from "./errors";
import type { SicknessType } from "./types";

type TypeRow = { id: number; name: string; active: boolean };

function mapType(row: TypeRow): SicknessType {
  return { id: row.id, name: row.name, active: row.active };
}

export async function listSicknessTypes(includeInactive = false): Promise<SicknessType[]> {
  const rows = await sql<TypeRow>(
    `select id, name, active
     from sickness_types
     where ($1::boolean = true or active = true)
     order by active desc, name`,
    [includeInactive],
  );
  return rows.map(mapType);
}

export async function getSicknessType(id: number): Promise<SicknessType | null> {
  const rows = await sql<TypeRow>("select id, name, active from sickness_types where id = $1", [id]);
  return rows[0] ? mapType(rows[0]) : null;
}

export async function findSicknessTypeByName(name: string): Promise<SicknessType | null> {
  const rows = await sql<TypeRow>(
    "select id, name, active from sickness_types where lower(name) = lower($1) limit 1",
    [name.trim()],
  );
  return rows[0] ? mapType(rows[0]) : null;
}

export async function resolveSicknessType(input: {
  sicknessTypeId?: number | null;
  category?: string | null;
  allowInactiveId?: number | null;
}): Promise<SicknessType> {
  if (input.sicknessTypeId) {
    const type = await getSicknessType(input.sicknessTypeId);
    if (!type) throw new Error("Choose a sickness type.");
    if (!type.active && type.id !== input.allowInactiveId) {
      throw new Error("That sickness type is no longer active.");
    }
    return type;
  }
  const rawName = input.category?.trim() ?? "";
  if (!rawName) throw new Error("Choose a sickness type.");
  const aliases: Record<string, string> = {
    "cold/flu": "Cold / Flu",
    "stomach/bug": "Stomach upset / Sickness bug",
    medical: "Medical appointment",
  };
  const name = aliases[rawName.toLowerCase()] ?? rawName;
  const existing = await findSicknessTypeByName(name);
  if (!existing) throw new Error("Choose a sickness type.");
  if (!existing.active && existing.id !== input.allowInactiveId) {
    throw new Error("That sickness type is no longer active.");
  }
  return existing;
}

export async function createSicknessType(name: string): Promise<SicknessType> {
  const trimmed = name.trim().replaceAll(/\s+/g, " ");
  if (trimmed.length < 2) throw new Error("Enter a sickness type name.");
  if (trimmed.length > 80) throw new Error("Sickness type names must be 80 characters or fewer.");
  const existing = await findSicknessTypeByName(trimmed);
  if (existing) {
    if (!existing.active) {
      await sql("update sickness_types set active = true, name = $2 where id = $1", [existing.id, trimmed]);
      const revived = await getSicknessType(existing.id);
      if (!revived) throw new Error("Could not restore that sickness type.");
      return revived;
    }
    throw new HttpError("That sickness type already exists.", 409);
  }
  const inserted = await sql<TypeRow>(
    `insert into sickness_types (name, active) values ($1, true) returning id, name, active`,
    [trimmed],
  );
  return mapType(inserted[0]);
}

export async function setSicknessTypeActive(id: number, active: boolean): Promise<SicknessType> {
  const existing = await getSicknessType(id);
  if (!existing) throw new HttpError("Sickness type not found.", 404);
  if (!active && existing.name.toLowerCase() === "other") {
    throw new Error("Other must stay available as the fallback sickness type.");
  }
  await sql("update sickness_types set active = $2 where id = $1", [id, active]);
  const updated = await getSicknessType(id);
  if (!updated) throw new Error("Could not update that sickness type.");
  return updated;
}
