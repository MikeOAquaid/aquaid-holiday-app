import { listBranches } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { parseHolidayYear } from "@/lib/calendar";
import { allowanceFor, listHolidaysForUser } from "@/lib/holidays";
import { error, json } from "@/lib/http";
import { isSuperAdmin } from "@/lib/types";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Please sign in.", 401);
  const url = new URL(request.url);
  const holidayYear = parseHolidayYear(url.searchParams.get("year"));
  const [allowance, requests, branches] = await Promise.all([
    allowanceFor(user, holidayYear),
    listHolidaysForUser(user.id, holidayYear),
    isSuperAdmin(user.role) ? listBranches() : Promise.resolve([]),
  ]);
  return json({ user, allowance, requests, branches });
}
