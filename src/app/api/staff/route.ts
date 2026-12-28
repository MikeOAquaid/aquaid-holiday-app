import { requireWriteBranchId, resolveViewBranchId } from "@/lib/access";
import { parseHolidayYear } from "@/lib/calendar";
import { error, fromError, isResponse, json, requireManager } from "@/lib/http";
import { createStaff, listStaff } from "@/lib/people";
import type { Role } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const year = parseHolidayYear(new URL(request.url).searchParams.get("year"));
  const branchId = await resolveViewBranchId(user, request);
  return json({ staff: await listStaff(branchId, year), year });
}

export async function POST(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    email?: string;
    password?: string;
    role?: Role;
    departmentId?: number;
    branchId?: number;
    startDate?: string | null;
    entitlementOverride?: number | null;
    jobTitle?: string | null;
    profileNote?: string | null;
  } | null;
  try {
    const branchId = await requireWriteBranchId(user, request, body?.branchId ?? null);
    const staff = await createStaff(
      user,
      {
        name: body?.name ?? "",
        email: body?.email ?? "",
        password: body?.password ?? "",
        role: body?.role ?? "staff",
        departmentId: Number(body?.departmentId),
        startDate: body?.startDate,
        entitlementOverride: body?.entitlementOverride,
        jobTitle: body?.jobTitle,
        profileNote: body?.profileNote,
      },
      branchId,
    );
    return json({ staff }, 201);
  } catch (err) {
    return fromError(err, "Could not add the staff member.");
  }
}
