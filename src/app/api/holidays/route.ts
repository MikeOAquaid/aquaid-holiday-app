import { createHolidayRequest, listHolidaysForUser, previewPolicyWarnings } from "@/lib/holidays";
import { error, isResponse, json, requireUser } from "@/lib/http";
import type { AbsenceType, DayPortion } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  if (url.searchParams.get("preview") === "1") {
    const startDate = url.searchParams.get("startDate") ?? "";
    const endDate = url.searchParams.get("endDate") ?? "";
    const portion = (url.searchParams.get("portion") ?? "full") as DayPortion;
    const absenceType = (url.searchParams.get("absenceType") ?? "holiday") as AbsenceType;
    try {
      const warnings = await previewPolicyWarnings(user, { startDate, endDate, portion, absenceType });
      return json({ warnings });
    } catch (err) {
      return error(err instanceof Error ? err.message : "Could not check policy warnings.");
    }
  }
  const year = Number(url.searchParams.get("year") ?? "2027");
  const requests = await listHolidaysForUser(user.id, year === 2026 ? 2026 : 2027);
  return json({ requests });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    startDate?: string;
    endDate?: string;
    portion?: DayPortion;
    absenceType?: AbsenceType;
    note?: string;
  } | null;
  try {
    const created = await createHolidayRequest(user, {
      startDate: body?.startDate ?? "",
      endDate: body?.endDate ?? "",
      portion: body?.portion ?? "full",
      absenceType: body?.absenceType ?? "holiday",
      note: body?.note,
    });
    return json({ request: created, warnings: created.warnings }, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not submit the request.");
  }
}
