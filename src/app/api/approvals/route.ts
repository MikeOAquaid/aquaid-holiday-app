import { listPendingApprovals } from "@/lib/holidays";
import { isResponse, json, requireManager } from "@/lib/http";

export async function GET() {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const approvals = await listPendingApprovals(user.branchId);
  return json({ approvals });
}
