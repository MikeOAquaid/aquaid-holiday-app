import { cancelHolidayRequest } from "@/lib/holidays";
import { error, isResponse, json, requireUser } from "@/lib/http";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await cancelHolidayRequest(user, Number(id));
    return json({ ok: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not cancel the request.");
  }
}
