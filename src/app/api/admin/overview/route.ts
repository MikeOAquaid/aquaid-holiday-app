import { listBranches, resolveViewBranchId } from "@/lib/access";
import { sql } from "@/lib/db";
import { error, isResponse, json, requireAdmin } from "@/lib/http";
import { listDepartments, listStaff } from "@/lib/people";
import { isSuperAdmin } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireAdmin();
  if (isResponse(user)) return user;
  const branchId = await resolveViewBranchId(user, request);
  const branches = isSuperAdmin(user.role)
    ? await listBranches()
    : (await listBranches()).filter((branch) => branch.id === user.branchId);
  const scopedBranchId = branchId ?? user.branchId;
  const [departments, staff] = await Promise.all([
    listDepartments(branchId),
    listStaff(branchId),
  ]);
  const pending = await sql<{ count: string }>(
    `select count(*)::text as count
     from holiday_requests h join users u on u.id = h.user_id
     where ($1::int is null or u.branch_id = $1) and h.status = 'pending'`,
    [branchId],
  );
  const ongoing = await sql<{ count: string }>(
    `select count(*)::text as count
     from sickness_records s join users u on u.id = s.user_id
     where ($1::int is null or u.branch_id = $1) and s.ongoing = true`,
    [branchId],
  );
  const current = branches.find((branch) => branch.id === (branchId ?? user.branchId)) ?? {
    id: user.branchId,
    name: user.branchName,
    slug: "",
    managerName: user.branchManagerName,
  };
  return json({
    branches,
    branch: { id: current.id, name: branchId == null && isSuperAdmin(user.role) ? "All branches" : current.name },
    departments,
    staffCount: staff.filter((s) => s.active).length,
    pendingHolidays: Number(pending[0]?.count ?? 0),
    ongoingSickness: Number(ongoing[0]?.count ?? 0),
    scopedBranchId,
  });
}

export async function PATCH(request: Request) {
  const user = await requireAdmin();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { branchName?: string; branchId?: number } | null;
  const name = body?.branchName?.trim();
  if (!name) return json({ error: "Enter a branch name." }, 400);
  const targetId = isSuperAdmin(user.role) ? (body?.branchId ?? user.viewBranchId ?? user.branchId) : user.branchId;
  if (!isSuperAdmin(user.role) && targetId !== user.branchId) {
    return error("You cannot access another branch.", 403);
  }
  if (isSuperAdmin(user.role) && user.viewBranchId == null && body?.branchId == null) {
    return error("Choose a branch before renaming it.");
  }
  await sql("update branches set name = $2 where id = $1", [targetId, name]);
  return json({ ok: true, name });
}
