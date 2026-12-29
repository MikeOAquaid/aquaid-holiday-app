import { resolveViewBranchId } from "@/lib/access";
import { parseHolidayYear } from "@/lib/calendar";
import { notifyBranchManagersOfHolidayRequest } from "@/lib/email";
import {
  createHolidayRequest,
  createManagerLeave,
  listHolidaysForUser,
  previewPolicyWarnings,
  teamHolidays,
} from "@/lib/holidays";
import { error, fromError, isResponse, json, requireUser } from "@/lib/http";
import { isManagerRole, type AbsenceType, type DayPortion } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  if (url.searchParams.get("preview") === "1") {
    const startDate = url.searchParams.get("startDate") ?? "";
    const endDate = url.searchParams.get("endDate") ?? "";
    const portion = (url.searchParams.get("portion") ?? "full") as DayPortion;
    const absenceType = (url.searchParams.get("absenceType") ?? "holiday") as AbsenceType;
    const leaveTypeId = Number(url.searchParams.get("leaveTypeId") ?? "0") || undefined;
    try {
      const warnings = await previewPolicyWarnings(user, { startDate, endDate, portion, absenceType, leaveTypeId });
      return json({ warnings });
    } catch (err) {
      return error(err instanceof Error ? err.message : "Could not check policy warnings.");
    }
  }
  const holidayYear = parseHolidayYear(url.searchParams.get("year"));
  if (url.searchParams.get("scope") === "team" && isManagerRole(user.role)) {
    const branchId = await resolveViewBranchId(user, request);
    return json({ requests: await teamHolidays(branchId, holidayYear) });
  }
  const requests = await listHolidaysForUser(user.id, holidayYear);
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
    leaveTypeId?: number;
    userId?: number;
    note?: string;
  } | null;
  try {
    const managerEntry = Boolean(body?.userId) && isManagerRole(user.role);
    if (body?.userId && !isManagerRole(user.role) && Number(body.userId) !== user.id) {
      return error("You cannot add leave for another employee.", 403);
    }
    const created = managerEntry
      ? await createManagerLeave(user, {
          userId: Number(body?.userId),
          startDate: body?.startDate ?? "",
          endDate: body?.endDate ?? "",
          portion: body?.portion ?? "full",
          leaveTypeId: body?.leaveTypeId,
          note: body?.note,
        })
      : await createHolidayRequest(user, {
          startDate: body?.startDate ?? "",
          endDate: body?.endDate ?? "",
          portion: body?.portion ?? "full",
          absenceType: body?.absenceType ?? "holiday",
          leaveTypeId: body?.leaveTypeId,
          note: body?.note,
        });
    if (!managerEntry && !isManagerRole(user.role)) {
      await notifyBranchManagersOfHolidayRequest(user, created);
    }
    return json({ request: created, warnings: created.warnings }, 201);
  } catch (err) {
    return fromError(err, "Could not submit the request.");
  }
}
