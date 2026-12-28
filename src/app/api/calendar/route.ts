import { BANK_HOLIDAYS } from "@/lib/bank-holidays";
import { departmentApprovedCalendar } from "@/lib/holidays";
import { listDepartments } from "@/lib/people";
import { error, isResponse, json, requireUser } from "@/lib/http";
import { isManagerRole } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  const year = Number(url.searchParams.get("year") ?? "2026") === 2027 ? 2027 : 2026;
  const requestedDept = Number(url.searchParams.get("departmentId") ?? user.departmentId);
  const departments = await listDepartments(user.branchId);
  const departmentId = isManagerRole(user.role) ? requestedDept || user.departmentId : user.departmentId;
  if (!isManagerRole(user.role) && departmentId !== user.departmentId) {
    return error("You can only view your own department calendar.", 403);
  }
  const holidays = await departmentApprovedCalendar(departmentId, year);
  return json({
    year,
    departmentId,
    departments: isManagerRole(user.role) ? departments : departments.filter((d) => d.id === user.departmentId),
    holidays,
    bankHolidays: BANK_HOLIDAYS.filter((h) => h.date.startsWith(String(year))),
  });
}
