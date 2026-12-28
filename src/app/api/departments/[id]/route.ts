import { error, isResponse, json, requireManager } from "@/lib/http";
import { deleteDepartment, updateDepartment } from "@/lib/people";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { name?: string; maxOffAtOnce?: number } | null;
  try {
    const department = await updateDepartment(
      user.branchId,
      Number(id),
      body?.name ?? "",
      Number(body?.maxOffAtOnce ?? 1),
    );
    return json({ department });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not update the department.");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await deleteDepartment(user.branchId, Number(id));
    return json({ ok: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not delete the department.");
  }
}
