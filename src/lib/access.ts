import { cookies } from "next/headers";
import { sql } from "./db";
import { HttpError } from "./errors";
import { isSuperAdmin, type Branch, type SessionUser } from "./types";

export const BRANCH_SCOPE_COOKIE = "aquaid_branch_scope";

export function branchScopeCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  };
}

export async function listBranches(): Promise<Branch[]> {
  const rows = await sql<{ id: number; slug: string; name: string; manager_name: string | null }>(
    "select id, slug, name, manager_name from branches order by name",
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    managerName: row.manager_name,
  }));
}

export async function getBranch(id: number): Promise<Branch | null> {
  const rows = await sql<{ id: number; slug: string; name: string; manager_name: string | null }>(
    "select id, slug, name, manager_name from branches where id = $1",
    [id],
  );
  const row = rows[0];
  return row
    ? { id: row.id, slug: row.slug, name: row.name, managerName: row.manager_name }
    : null;
}

function parseBranchParam(raw: string | null): number | "all" | null {
  if (raw == null || raw === "") return null;
  if (raw === "all") return "all";
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function resolveViewBranchId(user: SessionUser, request: Request): Promise<number | null> {
  if (!isSuperAdmin(user.role)) return user.branchId;

  const url = new URL(request.url);
  const fromQuery =
    parseBranchParam(url.searchParams.get("branchId")) ?? parseBranchParam(url.searchParams.get("branch_id"));
  const store = await cookies();
  const fromCookie = parseBranchParam(store.get(BRANCH_SCOPE_COOKIE)?.value ?? null);
  const chosen = fromQuery ?? fromCookie ?? "all";
  if (chosen === "all") return null;

  const branch = await getBranch(chosen);
  return branch ? branch.id : null;
}

export async function requireWriteBranchId(user: SessionUser, request: Request, requested?: number | null): Promise<number> {
  if (!isSuperAdmin(user.role)) return user.branchId;
  if (requested && Number.isInteger(requested) && requested > 0) {
    const branch = await getBranch(requested);
    if (!branch) throw new HttpError("Choose a valid branch.", 400);
    return branch.id;
  }
  const viewId = await resolveViewBranchId(user, request);
  if (viewId) return viewId;
  throw new HttpError("Choose a branch before making this change.", 400);
}

export function assertSameBranch(actor: SessionUser, targetBranchId: number | null | undefined): void {
  if (isSuperAdmin(actor.role)) return;
  if (targetBranchId == null || targetBranchId !== actor.branchId) {
    throw new HttpError("You cannot access another branch.", 403);
  }
}

export async function userBranchId(userId: number): Promise<number | null> {
  const rows = await sql<{ branch_id: number }>("select branch_id from users where id = $1", [userId]);
  return rows[0]?.branch_id ?? null;
}

export async function holidayOwnerBranchId(holidayId: number): Promise<number | null> {
  const rows = await sql<{ branch_id: number }>(
    `select u.branch_id
     from holiday_requests h
     join users u on u.id = h.user_id
     where h.id = $1`,
    [holidayId],
  );
  return rows[0]?.branch_id ?? null;
}

export async function sicknessOwnerBranchId(recordId: number): Promise<number | null> {
  const rows = await sql<{ branch_id: number }>(
    `select u.branch_id
     from sickness_records s
     join users u on u.id = s.user_id
     where s.id = $1`,
    [recordId],
  );
  return rows[0]?.branch_id ?? null;
}

export async function departmentBranchId(departmentId: number): Promise<number | null> {
  const rows = await sql<{ branch_id: number }>("select branch_id from departments where id = $1", [departmentId]);
  return rows[0]?.branch_id ?? null;
}

export function branchFilterSql(column: string, branchId: number | null, params: unknown[]): string {
  if (branchId == null) return "true";
  params.push(branchId);
  return `${column} = $${params.length}`;
}
