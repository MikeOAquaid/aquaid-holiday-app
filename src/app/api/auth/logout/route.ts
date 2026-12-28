import { cookies } from "next/headers";
import { SESSION_COOKIE, destroySession, sessionCookieOptions } from "@/lib/auth";
import { json } from "@/lib/http";

export async function POST() {
  const store = await cookies();
  await destroySession(store.get(SESSION_COOKIE)?.value);
  const response = json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(new Date(0)), expires: new Date(0) });
  return response;
}
