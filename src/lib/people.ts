import { assertSameBranch, departmentBranchId } from "./access";
import { hashPassword } from "./auth";
import { sql } from "./db";
import { HttpError } from "./errors";
import { entitlementFromStartDate } from "./policy";
import { isSuperAdmin, type Department, type Role, type SessionUser, type StaffMember } from "./types";

export async function listDepartments(branchId: number | null): Promise<Department[]> {
  const rows = await sql<{
    id: number;
    branch_id: number;
    branch_name: string;
    name: string;
    max_off_at_once: number;
    staff_count: string;
  }>(
    `select d.id, d.branch_id, b.name as branch_name, d.name, d.max_off_at_once,
            count(u.id) filter (where u.active = true)::text as staff_count
     from departments d
     join branches b on b.id = d.branch_id
     left join users u on u.department_id = d.id
     where ($1::int is null or d.branch_id = $1)
     group by d.id, b.name
     order by b.name, d.name`,
    [branchId],
  );
  return rows.map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    branchName: row.branch_name,
    name: row.name,
    maxOffAtOnce: Number(row.max_off_at_once),
    staffCount: Number(row.staff_count),
  }));
}

export async function listStaff(branchId: number | null, year = 2027): Promise<StaffMember[]> {
  const rows = await sql<{
    id: number;
    name: string;
    email: string;
    role: Role;
    branch_id: number;
    branch_name: string;
    department_id: number;
    department_name: string;
    annual_entitlement: string | number;
    start_date: string | null;
    entitlement_override: string | number | null;
    job_title: string | null;
    profile_note: string | null;
    active: boolean;
  }>(
    `select u.id, u.name, u.email, u.role, u.branch_id, b.name as branch_name,
            u.department_id, d.name as department_name,
            u.annual_entitlement, u.start_date::text as start_date, u.entitlement_override,
            u.job_title, u.profile_note, u.active
     from users u
     join departments d on d.id = u.department_id
     join branches b on b.id = u.branch_id
     where ($1::int is null or u.branch_id = $1)
     order by u.active desc, b.name, d.name, u.name`,
    [branchId],
  );
  return rows.map((row) => {
    const override = row.entitlement_override == null ? null : Number(row.entitlement_override);
    const tier = entitlementFromStartDate(row.start_date, year, override);
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      branchId: row.branch_id,
      branchName: row.branch_name,
      departmentId: row.department_id,
      departmentName: row.department_name,
      annualEntitlement: tier.allowance,
      startDate: row.start_date,
      entitlementOverride: override,
      jobTitle: row.job_title,
      profileNote: row.profile_note,
      serviceTier: tier.tierLabel,
      calculatedDays: tier.calculatedDays,
      allowance: tier.allowance,
      active: row.active,
    };
  });
}

export async function createDepartment(branchId: number, name: string, maxOffAtOnce: number): Promise<Department> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Enter a department name.");
  if (!Number.isInteger(maxOffAtOnce) || maxOffAtOnce < 0) {
    throw new Error("Max off at once must be a whole number of 0 or more.");
  }
  try {
    await sql(
      `insert into departments (branch_id, name, max_off_at_once) values ($1, $2, $3)`,
      [branchId, trimmed, maxOffAtOnce],
    );
  } catch {
    throw new Error("A department with that name already exists.");
  }
  const list = await listDepartments(branchId);
  const created = list.find((d) => d.name === trimmed);
  if (!created) throw new Error("Could not create the department.");
  return created;
}

export async function updateDepartment(
  actor: SessionUser,
  id: number,
  name: string,
  maxOffAtOnce: number,
): Promise<Department> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Enter a department name.");
  if (!Number.isInteger(maxOffAtOnce) || maxOffAtOnce < 0) {
    throw new Error("Max off at once must be a whole number of 0 or more.");
  }
  const branchId = await departmentBranchId(id);
  if (branchId == null) throw new Error("Department not found.");
  assertSameBranch(actor, branchId);
  const result = await sql<{ id: number }>(
    `update departments set name = $3, max_off_at_once = $4
     where id = $1 and branch_id = $2
     returning id`,
    [id, branchId, trimmed, maxOffAtOnce],
  );
  if (!result[0]) throw new Error("Department not found.");
  const list = await listDepartments(branchId);
  const updated = list.find((d) => d.id === id);
  if (!updated) throw new Error("Department not found.");
  return updated;
}

export async function deleteDepartment(actor: SessionUser, id: number): Promise<void> {
  const branchId = await departmentBranchId(id);
  if (branchId == null) throw new Error("Department not found.");
  assertSameBranch(actor, branchId);
  const staff = await sql<{ count: string }>(
    "select count(*)::text as count from users where department_id = $1",
    [id],
  );
  if (Number(staff[0]?.count ?? 0) > 0) {
    throw new Error("Move or deactivate staff before deleting this department. Departments with people cannot be removed.");
  }
  const deleted = await sql<{ id: number }>(
    "delete from departments where id = $1 and branch_id = $2 returning id",
    [id, branchId],
  );
  if (!deleted[0]) throw new Error("Department not found.");
}

type StaffInput = {
  name: string;
  email: string;
  password?: string;
  role: Role;
  departmentId: number;
  branchId?: number;
  startDate?: string | null;
  entitlementOverride?: number | null;
  jobTitle?: string | null;
  profileNote?: string | null;
  annualEntitlement?: number;
  active?: boolean;
};

function normaliseDate(value?: string | null): string | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Start date must be YYYY-MM-DD.");
  return value;
}

function assertAssignableRole(actor: SessionUser, role: Role) {
  if (role === "super_admin" && !isSuperAdmin(actor.role)) {
    throw new HttpError("Only Head Office can create a super-admin account.", 403);
  }
  if (actor.role !== "admin" && actor.role !== "super_admin" && (role === "admin" || role === "super_admin")) {
    throw new Error("Only admins can create admin accounts.");
  }
}

export async function createStaff(actor: SessionUser, input: StaffInput, branchId: number): Promise<StaffMember> {
  if (!input.name.trim()) throw new Error("Enter a name.");
  if (!input.email.includes("@")) throw new Error("Enter a valid email.");
  if (!input.password || input.password.length < 8) throw new Error("Password must be at least 8 characters.");
  assertAssignableRole(actor, input.role);
  assertSameBranch(actor, branchId);
  const dept = await sql<{ id: number }>("select id from departments where id = $1 and branch_id = $2", [
    input.departmentId,
    branchId,
  ]);
  if (!dept[0]) throw new Error("Choose a department in this branch.");
  const startDate = normaliseDate(input.startDate);
  const override =
    input.entitlementOverride == null || input.entitlementOverride === ("" as unknown)
      ? null
      : Number(input.entitlementOverride);
  const tier = entitlementFromStartDate(startDate, 2027, override);
  const passwordHash = await hashPassword(input.password);
  try {
    await sql(
      `insert into users (
         branch_id, department_id, email, password_hash, name, role, annual_entitlement,
         start_date, entitlement_override, job_title, profile_note, must_change_password, active
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, true)`,
      [
        branchId,
        input.departmentId,
        input.email.trim().toLowerCase(),
        passwordHash,
        input.name.trim(),
        input.role,
        tier.allowance,
        startDate,
        override,
        input.jobTitle?.trim() || null,
        input.profileNote?.trim() || null,
      ],
    );
  } catch {
    throw new Error("That email is already in use.");
  }
  const staff = await listStaff(isSuperAdmin(actor.role) ? null : actor.branchId);
  const created = staff.find((s) => s.email === input.email.trim().toLowerCase());
  if (!created) throw new Error("Could not create the staff member.");
  return created;
}

export async function updateStaff(
  actor: SessionUser,
  id: number,
  input: StaffInput & { active: boolean },
  branchId?: number,
): Promise<StaffMember> {
  const existing = await sql<{ id: number; role: Role; branch_id: number }>(
    "select id, role, branch_id from users where id = $1",
    [id],
  );
  if (!existing[0]) throw new Error("Staff member not found.");
  assertSameBranch(actor, existing[0].branch_id);
  if (existing[0].role === "super_admin" && !isSuperAdmin(actor.role)) {
    throw new HttpError("Only Head Office can change a super-admin account.", 403);
  }
  if (actor.role !== "admin" && actor.role !== "super_admin" && (existing[0].role === "admin" || input.role === "admin")) {
    throw new Error("Only admins can change admin accounts.");
  }
  assertAssignableRole(actor, input.role);
  if (!input.name.trim()) throw new Error("Enter a name.");
  const targetBranchId = isSuperAdmin(actor.role) ? (branchId ?? input.branchId ?? existing[0].branch_id) : existing[0].branch_id;
  assertSameBranch(actor, targetBranchId);
  const dept = await sql<{ id: number }>("select id from departments where id = $1 and branch_id = $2", [
    input.departmentId,
    targetBranchId,
  ]);
  if (!dept[0]) throw new Error("Choose a department in this branch.");
  if (input.password && input.password.length < 8) throw new Error("Password must be at least 8 characters.");
  const startDate = normaliseDate(input.startDate);
  const override =
    input.entitlementOverride == null || Number.isNaN(Number(input.entitlementOverride))
      ? null
      : Number(input.entitlementOverride);
  const tier = entitlementFromStartDate(startDate, 2027, override);

  await sql(
    `update users
     set name = $2, email = $3, role = $4, department_id = $5, annual_entitlement = $6, active = $7,
         start_date = $8, entitlement_override = $9, job_title = $10, profile_note = $11, branch_id = $12
     where id = $1`,
    [
      id,
      input.name.trim(),
      input.email.trim().toLowerCase(),
      input.role,
      input.departmentId,
      tier.allowance,
      input.active,
      startDate,
      override,
      input.jobTitle?.trim() || null,
      input.profileNote?.trim() || null,
      targetBranchId,
    ],
  );
  if (input.password) {
    await sql("update users set password_hash = $2, must_change_password = true where id = $1", [
      id,
      await hashPassword(input.password),
    ]);
    await sql("delete from sessions where user_id = $1", [id]);
  }
  if (!input.active) {
    await sql("delete from sessions where user_id = $1", [id]);
  }
  const staff = await listStaff(isSuperAdmin(actor.role) ? null : actor.branchId);
  const updated = staff.find((s) => s.id === id);
  if (!updated) throw new Error("Staff member not found.");
  return updated;
}
