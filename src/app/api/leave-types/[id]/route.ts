import { setLeaveTypeActive } from "@/lib/leave-types";
import { error, fromError, isResponse, json, requireManager } from "@/lib/http";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { active?: boolean } | null;
  if (typeof body?.active !== "boolean") return error("Choose whether this leave type is active.");
  try {
    const type = await setLeaveTypeActive(Number(id), body.active);
    return json({ type });
  } catch (err) {
    return fromError(err, "Could not update the leave type.");
  }
}
