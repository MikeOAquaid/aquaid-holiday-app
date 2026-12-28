import { error, isResponse, json, requireManager, requireUser } from "@/lib/http";
import { createDepartment, listDepartments } from "@/lib/people";

export async function GET() {
  const user = await requireUser();
  if (isResponse(user)) return user;
  return json({ departments: await listDepartments(user.branchId) });
}

export async function POST(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { name?: string; maxOffAtOnce?: number } | null;
  try {
    const department = await createDepartment(user.branchId, body?.name ?? "", Number(body?.maxOffAtOnce ?? 1));
    return json({ department }, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not create the department.");
  }
}
