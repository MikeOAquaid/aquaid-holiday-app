import { sql } from "@/lib/db";
import { isResponse, json, requireAdmin } from "@/lib/http";
import { listDepartments, listStaff } from "@/lib/people";

export async function GET() {
  const user = await requireAdmin();
  if (isResponse(user)) return user;
  const branches = await sql<{ id: number; name: string; slug: string }>(
    "select id, name, slug from branches order by name",
  );
  const [departments, staff] = await Promise.all([listDepartments(user.branchId), listStaff(user.branchId)]);
  const pending = await sql<{ count: string }>(
    `select count(*)::text as count
     from holiday_requests h join users u on u.id = h.user_id
     where u.branch_id = $1 and h.status = 'pending'`,
    [user.branchId],
  );
  const ongoing = await sql<{ count: string }>(
    `select count(*)::text as count
     from sickness_records s join users u on u.id = s.user_id
     where u.branch_id = $1 and s.ongoing = true`,
    [user.branchId],
  );
  return json({
    branches,
    branch: { id: user.branchId, name: user.branchName },
    departments,
    staffCount: staff.filter((s) => s.active).length,
    pendingHolidays: Number(pending[0]?.count ?? 0),
    ongoingSickness: Number(ongoing[0]?.count ?? 0),
    futureBranches: ["Carlisle", "Essex", "Liverpool", "Scotland", "Southcoast", "Newmarket"],
  });
}

export async function PATCH(request: Request) {
  const user = await requireAdmin();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { branchName?: string } | null;
  const name = body?.branchName?.trim();
  if (!name) return json({ error: "Enter a branch name." }, 400);
  await sql("update branches set name = $2 where id = $1", [user.branchId, name]);
  return json({ ok: true, name });
}
