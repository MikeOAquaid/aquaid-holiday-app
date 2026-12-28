import { getCurrentUser } from "@/lib/auth";
import { allowanceFor, listHolidaysForUser } from "@/lib/holidays";
import { error, json } from "@/lib/http";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Please sign in.", 401);
  const url = new URL(request.url);
  const year = Number(url.searchParams.get("year") ?? "2027");
  const holidayYear = year === 2026 ? 2026 : 2027;
  const [allowance, requests] = await Promise.all([
    allowanceFor(user, holidayYear),
    listHolidaysForUser(user.id, holidayYear),
  ]);
  return json({ user, allowance, requests });
}
