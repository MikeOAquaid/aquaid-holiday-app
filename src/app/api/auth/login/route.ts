import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSession,
  findUserByEmail,
  sessionCookieOptions,
  sessionExpiryDate,
  toSessionUser,
  verifyPassword,
} from "@/lib/auth";
import { error, json } from "@/lib/http";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = body?.email?.trim() ?? "";
  const password = body?.password ?? "";
  if (!email || !password) return error("Enter your email and password.");

  const user = await findUserByEmail(email);
  if (!user || !user.active || !(await verifyPassword(password, user.password_hash))) {
    return error("Those sign-in details were not recognised.", 401);
  }

  const token = await createSession(user.id);
  const response = json({ user: toSessionUser(user) });
  response.cookies.set("aquaid_branch_scope", "all", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(sessionExpiryDate()));
  return response;
}

export async function GET() {
  return NextResponse.json({ error: "Use POST" }, { status: 405 });
}
