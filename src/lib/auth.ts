import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { BRANCH_SCOPE_COOKIE, getBranch } from "./access";
import { sql } from "./db";
import { isSuperAdmin, type Role, type SessionUser } from "./types";

export const SESSION_COOKIE = "aquaid_session";
const SESSION_DAYS = 14;

type UserRow = {
  id: number;
  branch_id: number;
  branch_name: string;
  branch_manager_name: string | null;
  department_id: number;
  department_name: string;
  email: string;
  name: string;
  role: Role;
  annual_entitlement: string | number;
  start_date: string | null;
  entitlement_override: string | number | null;
  job_title: string | null;
  profile_note: string | null;
  must_change_password: boolean;
  active: boolean;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function toSessionUser(
  row: UserRow,
  view?: { viewBranchId: number | null; viewBranchName: string; branchManagerName: string | null },
): SessionUser {
  const canViewAllBranches = isSuperAdmin(row.role);
  return {
    id: row.id,
    branchId: row.branch_id,
    branchName: row.branch_name,
    branchManagerName: view?.branchManagerName ?? row.branch_manager_name,
    departmentId: row.department_id,
    departmentName: row.department_name,
    email: row.email,
    name: row.name,
    role: row.role,
    annualEntitlement: Number(row.annual_entitlement),
    startDate: row.start_date,
    entitlementOverride: row.entitlement_override == null ? null : Number(row.entitlement_override),
    jobTitle: row.job_title,
    profileNote: row.profile_note,
    mustChangePassword: Boolean(row.must_change_password),
    active: row.active,
    canViewAllBranches,
    viewBranchId: view?.viewBranchId ?? (canViewAllBranches ? null : row.branch_id),
    viewBranchName: view?.viewBranchName ?? (canViewAllBranches ? "All branches" : row.branch_name),
  };
}

const USER_SELECT = `
  select u.id, u.branch_id, b.name as branch_name, b.manager_name as branch_manager_name,
         u.department_id, d.name as department_name,
         u.email, u.name, u.role, u.annual_entitlement, u.start_date::text as start_date,
         u.entitlement_override, u.job_title, u.profile_note, u.must_change_password, u.active
  from users u
  join branches b on b.id = u.branch_id
  join departments d on d.id = u.department_id
`;

export async function findUserByEmail(email: string): Promise<(UserRow & { password_hash: string }) | null> {
  const rows = await sql<UserRow & { password_hash: string }>(
    `select u.id, u.branch_id, b.name as branch_name, b.manager_name as branch_manager_name,
            u.department_id, d.name as department_name,
            u.email, u.name, u.role, u.annual_entitlement, u.start_date::text as start_date,
            u.entitlement_override, u.job_title, u.profile_note, u.must_change_password, u.active, u.password_hash
     from users u
     join branches b on b.id = u.branch_id
     join departments d on d.id = u.department_id
     where lower(u.email) = lower($1)
     limit 1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql("insert into sessions (id, user_id, expires_at) values ($1, $2, $3)", [
    hashToken(token),
    userId,
    expires.toISOString(),
  ]);
  return token;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await sql("delete from sessions where id = $1", [hashToken(token)]);
}

async function withViewScope(row: UserRow): Promise<SessionUser> {
  if (!isSuperAdmin(row.role)) {
    return toSessionUser(row, {
      viewBranchId: row.branch_id,
      viewBranchName: row.branch_name,
      branchManagerName: row.branch_manager_name,
    });
  }
  const store = await cookies();
  const raw = store.get(BRANCH_SCOPE_COOKIE)?.value ?? "all";
  if (raw === "all" || raw === "") {
    return toSessionUser(row, {
      viewBranchId: null,
      viewBranchName: "All branches",
      branchManagerName: row.branch_manager_name,
    });
  }
  const branch = await getBranch(Number(raw));
  if (!branch) {
    return toSessionUser(row, {
      viewBranchId: null,
      viewBranchName: "All branches",
      branchManagerName: row.branch_manager_name,
    });
  }
  return toSessionUser(row, {
    viewBranchId: branch.id,
    viewBranchName: branch.name,
    branchManagerName: branch.managerName,
  });
}

export async function getUserFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const rows = await sql<UserRow>(
    `${USER_SELECT}
     join sessions s on s.user_id = u.id
     where s.id = $1 and s.expires_at > now() and u.active = true
     limit 1`,
    [hashToken(token)],
  );
  return rows[0] ? withViewScope(rows[0]) : null;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return getUserFromToken(store.get(SESSION_COOKIE)?.value);
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  };
}

export function sessionExpiryDate(): Date {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}
