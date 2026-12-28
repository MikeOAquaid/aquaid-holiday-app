import { cancelHolidayRequest } from "@/lib/holidays";
import { fromError, isResponse, json, requireUser } from "@/lib/http";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const { id } = await context.params;
  try {
    await cancelHolidayRequest(user, Number(id));
    return json({ ok: true });
  } catch (err) {
    return fromError(err, "Could not cancel the request.");
  }
}
