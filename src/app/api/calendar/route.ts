import { BANK_HOLIDAYS } from "@/lib/bank-holidays";
import { departmentCalendar } from "@/lib/holidays";
import { listDepartments } from "@/lib/people";
import { error, isResponse, json, requireUser } from "@/lib/http";
import { listSicknessVisibleTo } from "@/lib/sickness";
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
  const [holidays, sickness] = await Promise.all([
    departmentCalendar(departmentId, year),
    listSicknessVisibleTo(user, year),
  ]);
  const visibleSickness = isManagerRole(user.role)
    ? sickness.filter((record) => {
        const dept = departments.find((d) => d.id === departmentId);
        return dept ? record.departmentName === dept.name : true;
      })
    : sickness.filter((record) => record.userId === user.id);
  return json({
    year,
    departmentId,
    departments: isManagerRole(user.role) ? departments : departments.filter((d) => d.id === user.departmentId),
    holidays,
    sickness: visibleSickness,
    bankHolidays: BANK_HOLIDAYS.filter((h) => h.date.startsWith(String(year))),
  });
}
