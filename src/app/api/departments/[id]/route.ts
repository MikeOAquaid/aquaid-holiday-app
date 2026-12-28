import { fromError, isResponse, json, requireManager } from "@/lib/http";
import { deleteDepartment, updateDepartment } from "@/lib/people";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { name?: string; maxOffAtOnce?: number } | null;
  try {
    const department = await updateDepartment(
      user,
      Number(id),
      body?.name ?? "",
      Number(body?.maxOffAtOnce ?? 1),
    );
    return json({ department });
  } catch (err) {
    return fromError(err, "Could not update the department.");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await deleteDepartment(user, Number(id));
    return json({ ok: true });
  } catch (err) {
    return fromError(err, "Could not delete the department.");
  }
}
