import { assertHolidayAccess, clashReportFor, getHoliday, reviewHoliday } from "@/lib/holidays";
import { error, fromError, isResponse, json, requireManager } from "@/lib/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await assertHolidayAccess(user, Number(id));
    const holiday = await getHoliday(Number(id));
    if (!holiday) return error("Holiday request not found.", 404);
    return json({ request: holiday, clash: await clashReportFor(holiday) });
  } catch (err) {
    return fromError(err, "Could not load the holiday request.");
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    decision?: "approved" | "declined";
    note?: string;
  } | null;
  if (body?.decision !== "approved" && body?.decision !== "declined") {
    return error("Choose approve or decline.");
  }
  try {
    await assertHolidayAccess(user, Number(id));
    const updated = await reviewHoliday(user, Number(id), body.decision, body.note);
    return json({ request: updated });
  } catch (err) {
    return fromError(err, "Could not review the request.");
  }
}
