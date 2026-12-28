import { error, isResponse, json, requireManager } from "@/lib/http";
import { deleteSickness, getSickness, updateSickness } from "@/lib/sickness";
import type { DayPortion, SicknessCategory } from "@/lib/types";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const existing = await getSickness(Number(id));
  if (!existing) return error("Sickness record not found.", 404);
  const body = (await request.json().catch(() => null)) as {
    startDate?: string;
    endDate?: string | null;
    ongoing?: boolean;
    portion?: DayPortion;
    category?: SicknessCategory;
    notes?: string;
    fitNote?: boolean;
    selfCertification?: boolean;
    returnToWork?: boolean;
  } | null;
  try {
    const record = await updateSickness(user, Number(id), {
      startDate: body?.startDate ?? existing.startDate,
      endDate: body?.endDate === undefined ? existing.endDate : body.endDate,
      ongoing: body?.ongoing ?? existing.ongoing,
      portion: body?.portion ?? existing.portion,
      category: body?.category ?? existing.category,
      notes: body?.notes ?? existing.notes ?? undefined,
      fitNote: body?.fitNote ?? existing.fitNote,
      selfCertification: body?.selfCertification ?? existing.selfCertification,
      returnToWork: body?.returnToWork ?? existing.returnToWork,
    });
    return json({ record });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not update the sickness record.");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await deleteSickness(user, Number(id));
    return json({ ok: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not delete the sickness record.");
  }
}
