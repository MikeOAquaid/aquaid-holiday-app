import { BRANCH_SCOPE_COOKIE, branchScopeCookieOptions, getBranch } from "@/lib/access";
import { error, isResponse, json, requireSuperAdmin } from "@/lib/http";
import { sessionExpiryDate } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await requireSuperAdmin();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { branchId?: number | "all" | null } | null;
  const raw = body?.branchId;
  let value = "all";
  if (raw !== "all" && raw != null) {
    const branch = await getBranch(Number(raw));
    if (!branch) return error("Choose a valid branch.");
    value = String(branch.id);
  }
  const response = json({ ok: true, branchId: value === "all" ? null : Number(value) });
  response.cookies.set(BRANCH_SCOPE_COOKIE, value, branchScopeCookieOptions(sessionExpiryDate()));
  return response;
}
