import { deleteManagerLeave, getHoliday, updateManagerLeave } from "@/lib/holidays";
import { error, fromError, isResponse, json, requireManager } from "@/lib/http";
import type { DayPortion } from "@/lib/types";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const existing = await getHoliday(Number(id));
  if (!existing) return error("Leave entry not found.", 404);
  const body = (await request.json().catch(() => null)) as {
    startDate?: string;
    endDate?: string;
    portion?: DayPortion;
    leaveTypeId?: number;
    note?: string;
  } | null;
  try {
    const updated = await updateManagerLeave(user, Number(id), {
      startDate: body?.startDate ?? existing.startDate,
      endDate: body?.endDate ?? existing.endDate,
      portion: body?.portion ?? existing.portion,
      leaveTypeId: body?.leaveTypeId ?? existing.leaveTypeId,
      note: body?.note ?? existing.note ?? undefined,
    });
    return json({ request: updated });
  } catch (err) {
    return fromError(err, "Could not update the leave entry.");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await deleteManagerLeave(user, Number(id));
    return json({ ok: true });
  } catch (err) {
    return fromError(err, "Could not delete the leave entry.");
  }
}
