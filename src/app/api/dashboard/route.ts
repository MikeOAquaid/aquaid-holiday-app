import { resolveViewBranchId } from "@/lib/access";
import { parseHolidayYear } from "@/lib/calendar";
import { allowanceFor, listHolidaysForUser, listPendingApprovals } from "@/lib/holidays";
import { isResponse, json, requireUser } from "@/lib/http";
import { listStaff } from "@/lib/people";
import { listSicknessVisibleTo } from "@/lib/sickness";
import { isManagerRole } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const year = parseHolidayYear(new URL(request.url).searchParams.get("year"));
  const branchId = await resolveViewBranchId(user, request);
  const [allowance, requests, sickness] = await Promise.all([
    allowanceFor(user, year),
    listHolidaysForUser(user.id, year),
    listSicknessVisibleTo(user, year, branchId),
  ]);
  if (!isManagerRole(user.role)) {
    return json({ user, allowance, requests, sickness });
  }
  const [staff, approvals] = await Promise.all([listStaff(branchId, year), listPendingApprovals(branchId)]);
  return json({ user, allowance, requests, sickness, staff, approvals });
}
