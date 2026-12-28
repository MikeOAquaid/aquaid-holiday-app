import { requireWriteBranchId, resolveViewBranchId } from "@/lib/access";
import { fromError, isResponse, json, requireManager, requireUser } from "@/lib/http";
import { createDepartment, listDepartments } from "@/lib/people";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const branchId = await resolveViewBranchId(user, request);
  return json({ departments: await listDepartments(branchId) });
}

export async function POST(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    maxOffAtOnce?: number;
    branchId?: number;
  } | null;
  try {
    const branchId = await requireWriteBranchId(user, request, body?.branchId ?? null);
    const department = await createDepartment(branchId, body?.name ?? "", Number(body?.maxOffAtOnce ?? 1));
    return json({ department }, 201);
  } catch (err) {
    return fromError(err, "Could not create the department.");
  }
}
