import { error, isResponse, json, requireManager } from "@/lib/http";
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
    annualEntitlement?: number;
    active?: boolean;
  } | null;
  try {
    const staff = await updateStaff(user, Number(id), {
      name: body?.name ?? "",
      email: body?.email ?? "",
      password: body?.password,
      role: body?.role ?? "staff",
      departmentId: Number(body?.departmentId),
      annualEntitlement: Number(body?.annualEntitlement ?? 25),
      active: body?.active ?? true,
    });
    return json({ staff });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not update the staff member.");
  }
}
