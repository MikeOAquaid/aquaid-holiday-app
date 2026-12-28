import { createHolidayRequest, listHolidaysForUser } from "@/lib/holidays";
import { error, isResponse, json, requireUser } from "@/lib/http";
import type { DayPortion } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const year = Number(new URL(request.url).searchParams.get("year") ?? "2026");
  const requests = await listHolidaysForUser(user.id, year === 2027 ? 2027 : 2026);
  return json({ requests });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    startDate?: string;
    endDate?: string;
    portion?: DayPortion;
    note?: string;
  } | null;
  try {
    const created = await createHolidayRequest(user, {
      startDate: body?.startDate ?? "",
      endDate: body?.endDate ?? "",
      portion: body?.portion ?? "full",
      note: body?.note,
    });
    return json({ request: created }, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not submit the request.");
  }
}
