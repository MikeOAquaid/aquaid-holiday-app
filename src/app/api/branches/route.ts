import { listBranches } from "@/lib/access";
import { isResponse, json, requireSuperAdmin } from "@/lib/http";

export async function GET() {
  const user = await requireSuperAdmin();
  if (isResponse(user)) return user;
  return json({ branches: await listBranches() });
}
