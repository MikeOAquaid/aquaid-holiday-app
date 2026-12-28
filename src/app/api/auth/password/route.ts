import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { sql } from "@/lib/db";
import { error, json } from "@/lib/http";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Please sign in.", 401);
  const body = (await request.json().catch(() => null)) as {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  } | null;
  const currentPassword = body?.currentPassword ?? "";
  const newPassword = body?.newPassword ?? "";
  const confirmPassword = body?.confirmPassword ?? "";
  if (!currentPassword) return error("Enter your current or temporary password.");
  if (newPassword.length < 8) return error("New password must be at least 8 characters.");
  if (newPassword !== confirmPassword) return error("New password and confirmation do not match.");
  if (newPassword === currentPassword) return error("Choose a new password that is different from the current one.");

  const rows = await sql<{ password_hash: string }>("select password_hash from users where id = $1", [user.id]);
  if (!rows[0] || !(await verifyPassword(currentPassword, rows[0].password_hash))) {
    return error("Current password was not recognised.", 401);
  }

  await sql("update users set password_hash = $2, must_change_password = false where id = $1", [
    user.id,
    await hashPassword(newPassword),
  ]);
  return json({ ok: true });
}
