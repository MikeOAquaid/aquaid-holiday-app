import { BANK_HOLIDAYS } from "@/lib/bank-holidays";
import { teamHolidays } from "@/lib/holidays";
import { isResponse, json, requireManager } from "@/lib/http";
import { listDepartments } from "@/lib/people";
import { listSickness } from "@/lib/sickness";

export async function GET(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  const year = Number(url.searchParams.get("year") ?? "2026") === 2027 ? 2027 : 2026;
  const departmentId = Number(url.searchParams.get("departmentId") ?? "0") || undefined;
  const [departments, holidays, sickness] = await Promise.all([
    listDepartments(user.branchId),
    teamHolidays(user.branchId, year, departmentId),
    listSickness(user.branchId, year),
  ]);
  const filteredSickness = departmentId
    ? sickness.filter((record) => {
        const dept = departments.find((d) => d.id === departmentId);
        return dept ? record.departmentName === dept.name : true;
      })
    : sickness;
  return json({
    year,
    departments,
    holidays,
    sickness: filteredSickness,
    bankHolidays: BANK_HOLIDAYS.filter((h) => h.date.startsWith(String(year))),
  });
}
