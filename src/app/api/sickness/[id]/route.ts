import { error, fromError, isResponse, json, requireManager } from "@/lib/http";
import { assertSicknessAccess, deleteSickness, getSickness, updateSickness } from "@/lib/sickness";
import type { DayPortion, SicknessCategory } from "@/lib/types";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await assertSicknessAccess(user, Number(id));
    const record = await getSickness(Number(id));
    if (!record) return error("Sickness record not found.", 404);
    return json({ record });
  } catch (err) {
    return fromError(err, "Could not load the sickness record.");
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await assertSicknessAccess(user, Number(id));
    const existing = await getSickness(Number(id));
    if (!existing) return error("Sickness record not found.", 404);
    const body = (await request.json().catch(() => null)) as {
      startDate?: string;
      endDate?: string | null;
      ongoing?: boolean;
      portion?: DayPortion;
      category?: SicknessCategory;
      sicknessTypeId?: number;
      notes?: string;
      fitNote?: boolean;
      selfCertification?: boolean;
      returnToWork?: boolean;
    } | null;
    const record = await updateSickness(user, Number(id), {
      startDate: body?.startDate ?? existing.startDate,
      endDate: body?.endDate === undefined ? existing.endDate : body.endDate,
      ongoing: body?.ongoing ?? existing.ongoing,
      portion: body?.portion ?? existing.portion,
      category: body?.category ?? existing.category,
      sicknessTypeId: body?.sicknessTypeId ?? existing.sicknessTypeId,
      notes: body?.notes ?? existing.notes ?? undefined,
      fitNote: body?.fitNote ?? existing.fitNote,
      selfCertification: body?.selfCertification ?? existing.selfCertification,
      returnToWork: body?.returnToWork ?? existing.returnToWork,
    });
    return json({ record });
  } catch (err) {
    return fromError(err, "Could not update the sickness record.");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await assertSicknessAccess(user, Number(id));
    await deleteSickness(user, Number(id));
    return json({ ok: true });
  } catch (err) {
    return fromError(err, "Could not delete the sickness record.");
  }
}
