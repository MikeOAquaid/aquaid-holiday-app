import { assertStaffAccess } from "@/lib/sickness";
import { fromError, isResponse, json, requireManager } from "@/lib/http";
import { updateStaff } from "@/lib/people";
import type { Role } from "@/lib/types";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const { id } = await context.params;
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
    active?: boolean;
  } | null;
  try {
    await assertStaffAccess(user, Number(id));
    const staff = await updateStaff(
      user,
      Number(id),
      {
        name: body?.name ?? "",
        email: body?.email ?? "",
        password: body?.password,
        role: body?.role ?? "staff",
        departmentId: Number(body?.departmentId),
        branchId: body?.branchId,
        startDate: body?.startDate,
        entitlementOverride: body?.entitlementOverride,
        jobTitle: body?.jobTitle,
        profileNote: body?.profileNote,
        active: body?.active ?? true,
      },
      body?.branchId,
    );
    return json({ staff });
  } catch (err) {
    return fromError(err, "Could not update the staff member.");
  }
}
