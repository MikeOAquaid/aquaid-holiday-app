import { createSicknessType, listSicknessTypes } from "@/lib/sickness-types";
import { fromError, isResponse, json, requireManager } from "@/lib/http";

export async function GET(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const includeInactive = new URL(request.url).searchParams.get("includeInactive") === "1";
  return json({ types: await listSicknessTypes(includeInactive) });
}

export async function POST(request: Request) {
  const user = await requireManager();
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  try {
    const type = await createSicknessType(body?.name ?? "");
    return json({ type }, 201);
  } catch (err) {
    return fromError(err, "Could not add the sickness type.");
  }
}
