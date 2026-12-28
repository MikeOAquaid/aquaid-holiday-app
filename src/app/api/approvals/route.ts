import { resolveViewBranchId } from "@/lib/access";
import { listPendingApprovals } from "@/lib/holidays";
import { isResponse, json, requireManager } from "@/lib/http";

export async function GET(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const branchId = await resolveViewBranchId(user, request);
  const approvals = await listPendingApprovals(branchId);
  return json({ approvals });
}
