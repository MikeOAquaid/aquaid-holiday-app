import { departmentBranchId, resolveViewBranchId } from "@/lib/access";
import { BANK_HOLIDAYS } from "@/lib/bank-holidays";
import { parseHolidayYear } from "@/lib/calendar";
import { teamHolidays } from "@/lib/holidays";
import { error, isResponse, json, requireUser } from "@/lib/http";
import { listDepartments } from "@/lib/people";
import { listSicknessVisibleTo } from "@/lib/sickness";
import { isManagerRole } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  const year = parseHolidayYear(url.searchParams.get("year"));
  const requestedDept = Number(url.searchParams.get("departmentId") ?? "0") || undefined;
  if (!isManagerRole(user.role) && requestedDept && requestedDept !== user.departmentId) {
    return error("You can only view your own department calendar.", 403);
  }
  const branchId = await resolveViewBranchId(user, request);
  if (requestedDept) {
    const deptBranchId = await departmentBranchId(requestedDept);
    if (deptBranchId == null) return error("Department not found.", 404);
    if (branchId != null && deptBranchId !== branchId) {
      return error("You cannot access another branch.", 403);
    }
  }
  const departmentId = isManagerRole(user.role) ? requestedDept : user.departmentId;
  const [departments, holidays, sickness] = await Promise.all([
    listDepartments(branchId),
    teamHolidays(branchId, year, departmentId),
    listSicknessVisibleTo(user, year, branchId),
  ]);
  const filteredSickness = departmentId
    ? sickness.filter((record) => {
        const dept = departments.find((d) => d.id === departmentId);
        if (!isManagerRole(user.role)) return record.userId === user.id;
        return dept
          ? record.departmentName === dept.name && (!dept.branchName || record.branchName === dept.branchName)
          : true;
      })
    : sickness.filter((record) => isManagerRole(user.role) || record.userId === user.id);
  return json({
    year,
    departments: isManagerRole(user.role) ? departments : departments.filter((d) => d.id === user.departmentId),
    holidays: isManagerRole(user.role)
      ? holidays
      : holidays.filter((holiday) => holiday.departmentId === user.departmentId),
    sickness: filteredSickness,
    bankHolidays: BANK_HOLIDAYS.filter((h) => h.date.startsWith(String(year))),
  });
}
