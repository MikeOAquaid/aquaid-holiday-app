import { createLeaveType, listLeaveTypes } from "@/lib/leave-types";
import { fromError, isResponse, json, requireManager, requireUser } from "@/lib/http";
import { isManagerRole } from "@/lib/types";

export async function GET(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const includeInactive =
    isManagerRole(user.role) && new URL(request.url).searchParams.get("includeInactive") === "1";
  return json({ types: await listLeaveTypes(includeInactive) });
}

export async function POST(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    countsAgainstAllowance?: boolean;
  } | null;
  try {
    const type = await createLeaveType(body?.name ?? "", Boolean(body?.countsAgainstAllowance));
    return json({ type }, 201);
  } catch (err) {
    return fromError(err, "Could not add the leave type.");
  }
}
