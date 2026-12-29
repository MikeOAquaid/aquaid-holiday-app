import { resolveViewBranchId } from "@/lib/access";
import { parseHolidayYear } from "@/lib/calendar";
import { error, fromError, isResponse, json, requireManager, requireUser } from "@/lib/http";
import { createSickness, listSicknessVisibleTo } from "@/lib/sickness";
import type { DayPortion, SicknessCategory } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const yearParam = new URL(request.url).searchParams.get("year");
  const year = yearParam ? parseHolidayYear(yearParam) : undefined;
  const branchId = await resolveViewBranchId(user, request);
  return json({ records: await listSicknessVisibleTo(user, year, branchId) });
}

export async function POST(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    userId?: number;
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
  try {
    const record = await createSickness(user, {
      userId: Number(body?.userId),
      startDate: body?.startDate ?? "",
      endDate: body?.endDate,
      ongoing: Boolean(body?.ongoing),
      portion: body?.portion ?? "full",
      category: body?.category,
      sicknessTypeId: body?.sicknessTypeId,
      notes: body?.notes,
      fitNote: Boolean(body?.fitNote),
      selfCertification: Boolean(body?.selfCertification),
      returnToWork: Boolean(body?.returnToWork),
    });
    return json({ record }, 201);
  } catch (err) {
    return fromError(err, "Could not save the sickness record.");
  }
}
