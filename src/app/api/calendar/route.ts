import { departmentBranchId, resolveViewBranchId } from "@/lib/access";
import { BANK_HOLIDAYS } from "@/lib/bank-holidays";
import { parseHolidayYear } from "@/lib/calendar";
import { departmentCalendar } from "@/lib/holidays";
import { listDepartments } from "@/lib/people";
import { error, isResponse, json, requireUser } from "@/lib/http";
import { listSicknessVisibleTo } from "@/lib/sickness";
import { isManagerRole } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  const year = parseHolidayYear(url.searchParams.get("year"));
  const branchId = await resolveViewBranchId(user, request);
  const requestedDept = Number(url.searchParams.get("departmentId") ?? "0") || undefined;
  const departments = await listDepartments(branchId);
  if (!isManagerRole(user.role) && requestedDept && requestedDept !== user.departmentId) {
    return error("You can only view your own department calendar.", 403);
  }
  const departmentId = isManagerRole(user.role) ? requestedDept || user.departmentId : user.departmentId;
  if (requestedDept) {
    const deptBranchId = await departmentBranchId(requestedDept);
    if (deptBranchId == null) return error("Department not found.", 404);
    if (branchId != null && deptBranchId !== branchId) {
      return error("You cannot access another branch.", 403);
    }
    if (!isManagerRole(user.role) && deptBranchId !== user.branchId) {
      return error("You cannot access another branch.", 403);
    }
  }
  const selected = departments.find((d) => d.id === departmentId) ?? departments[0];
  const resolvedDepartmentId = selected?.id ?? departmentId;
  const [holidays, sickness] = await Promise.all([
    departmentCalendar(resolvedDepartmentId, year, ["approved", "pending"], branchId),
    listSicknessVisibleTo(user, year, branchId),
  ]);
  const visibleSickness = isManagerRole(user.role)
    ? sickness.filter((record) => {
        const dept = departments.find((d) => d.id === resolvedDepartmentId);
        return dept ? record.departmentName === dept.name && (!dept.branchName || record.branchName === dept.branchName) : true;
      })
    : sickness.filter((record) => record.userId === user.id);
  return json({
    year,
    departmentId: resolvedDepartmentId,
    departments: isManagerRole(user.role) ? departments : departments.filter((d) => d.id === user.departmentId),
    holidays,
    sickness: visibleSickness,
    bankHolidays: BANK_HOLIDAYS.filter((h) => h.date.startsWith(String(year))),
  });
}
