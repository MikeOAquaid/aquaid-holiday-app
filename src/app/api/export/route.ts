import { resolveViewBranchId } from "@/lib/access";
import { parseHolidayYear } from "@/lib/calendar";
import { sql } from "@/lib/db";
import { error, isResponse, requireManager } from "@/lib/http";

function csvEscape(value: unknown): string {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  return [headers.join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n");
}

export async function GET(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const url = new URL(request.url);
  const year = parseHolidayYear(url.searchParams.get("year"));
  const monthRaw = url.searchParams.get("month");
  const month = monthRaw ? Number(monthRaw) : null;
  if (month != null && (month < 1 || month > 12)) return error("Choose a month from 1 to 12.");
  const type = url.searchParams.get("type") ?? "all";
  const branchId = await resolveViewBranchId(user, request);

  const holidayRows = await sql<{
    name: string;
    email: string;
    branch: string;
    department: string;
    start_date: string;
    end_date: string;
    portion: string;
    working_days: string;
    status: string;
    note: string | null;
    review_note: string | null;
    leave_type: string;
  }>(
    `select u.name, u.email, b.name as branch, d.name as department,
            h.start_date::text as start_date, h.end_date::text as end_date,
            h.portion, h.working_days::text as working_days, h.status, h.note, h.review_note,
            lt.name as leave_type
     from holiday_requests h
     join users u on u.id = h.user_id
     join departments d on d.id = u.department_id
     join branches b on b.id = u.branch_id
     join leave_types lt on lt.id = h.leave_type_id
     where ($1::int is null or u.branch_id = $1)
       and extract(year from h.start_date) = $2
       and ($3::int is null or extract(month from h.start_date) = $3 or extract(month from h.end_date) = $3)
     order by h.start_date, u.name`,
    [branchId, year, month],
  );

  const sicknessRows = await sql<{
    name: string;
    email: string;
    branch: string;
    department: string;
    start_date: string;
    end_date: string | null;
    ongoing: boolean;
    portion: string;
    category: string;
    sickness_type: string;
    notes: string | null;
    fit_note: boolean;
    return_to_work: boolean;
  }>(
    `select u.name, u.email, b.name as branch, d.name as department,
            s.start_date::text as start_date, s.end_date::text as end_date, s.ongoing,
            s.portion, s.category, coalesce(st.name, s.category) as sickness_type, s.notes, s.fit_note, s.return_to_work
     from sickness_records s
     join users u on u.id = s.user_id
     join departments d on d.id = u.department_id
     join branches b on b.id = u.branch_id
     left join sickness_types st on st.id = s.sickness_type_id
     where ($1::int is null or u.branch_id = $1)
       and extract(year from s.start_date) = $2
       and ($3::int is null or extract(month from s.start_date) = $3
            or (s.end_date is not null and extract(month from s.end_date) = $3)
            or s.ongoing = true)
     order by s.start_date, u.name`,
    [branchId, year, month],
  );

  const holidayCsv = toCsv(
    ["Name", "Email", "Branch", "Department", "Leave type", "Start", "End", "Portion", "Working days", "Status", "Note", "Review note"],
    holidayRows.map((r) => [
      r.name,
      r.email,
      r.branch,
      r.department,
      r.leave_type,
      r.start_date,
      r.end_date,
      r.portion,
      r.working_days,
      r.status,
      r.note,
      r.review_note,
    ]),
  );
  const sicknessCsv = toCsv(
    [
      "Name",
      "Email",
      "Branch",
      "Department",
      "Start",
      "End",
      "Ongoing",
      "Portion",
      "Sickness type",
      "Notes",
      "Fit note",
      "Return to work",
    ],
    sicknessRows.map((r) => [
      r.name,
      r.email,
      r.branch,
      r.department,
      r.start_date,
      r.end_date,
      r.ongoing ? "yes" : "no",
      r.portion,
      r.sickness_type,
      r.notes,
      r.fit_note ? "yes" : "no",
      r.return_to_work ? "yes" : "no",
    ]),
  );

  const stamp = month ? `${year}-${String(month).padStart(2, "0")}` : String(year);
  const slug = (user.viewBranchName || user.branchName).toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  let body = "";
  let filename = `aquaid-${slug}-${stamp}.csv`;
  if (type === "holidays") {
    body = holidayCsv;
    filename = `aquaid-${slug}-holidays-${stamp}.csv`;
  } else if (type === "sickness") {
    body = sicknessCsv;
    filename = `aquaid-${slug}-sickness-${stamp}.csv`;
  } else {
    body = `HOLIDAYS\n${holidayCsv}\n\nSICKNESS\n${sicknessCsv}\n`;
  }

  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
