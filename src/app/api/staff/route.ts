import { error, isResponse, json, requireManager } from "@/lib/http";
import { createStaff, listStaff } from "@/lib/people";
import type { Role } from "@/lib/types";

export async function GET() {
  const user = await requireManager();
  if (isResponse(user)) return user;
  return json({ staff: await listStaff(user.branchId) });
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
    annualEntitlement?: number;
  } | null;
  try {
    const staff = await createStaff(user, {
      name: body?.name ?? "",
      email: body?.email ?? "",
      password: body?.password ?? "",
      role: body?.role ?? "staff",
      departmentId: Number(body?.departmentId),
      annualEntitlement: Number(body?.annualEntitlement ?? 25),
    });
    return json({ staff }, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not add the staff member.");
  }
}
