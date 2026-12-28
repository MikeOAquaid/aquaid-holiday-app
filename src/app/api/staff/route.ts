import { error, isResponse, json, requireManager } from "@/lib/http";
import { createStaff, listStaff } from "@/lib/people";
import type { Role } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const year = Number(new URL(request.url).searchParams.get("year") ?? "2027") === 2026 ? 2026 : 2027;
  return json({ staff: await listStaff(user.branchId, year), year });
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
    startDate?: string | null;
    entitlementOverride?: number | null;
    jobTitle?: string | null;
    profileNote?: string | null;
  } | null;
  try {
    const staff = await createStaff(user, {
      name: body?.name ?? "",
      email: body?.email ?? "",
      password: body?.password ?? "",
      role: body?.role ?? "staff",
      departmentId: Number(body?.departmentId),
      startDate: body?.startDate,
      entitlementOverride: body?.entitlementOverride,
      jobTitle: body?.jobTitle,
      profileNote: body?.profileNote,
    });
    return json({ staff }, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not add the staff member.");
  }
}
