import { randomBytes } from "node:crypto";
import { assertSameBranch } from "@/lib/access";
import { hashPassword } from "@/lib/auth";
import { sql } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { canManageRole, error, fromError, isResponse, json, requireManager } from "@/lib/http";
import type { Role } from "@/lib/types";

function temporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return `Aq${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")}`;
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireManager();
  if (isResponse(actor)) return actor;
  const { id } = await context.params;
  try {
    const target = await sql<{ id: number; name: string; role: Role; branch_id: number; active: boolean }>(
      "select id, name, role, branch_id, active from users where id = $1",
      [Number(id)],
    );
    if (!target[0]) return error("Staff member not found.", 404);
    assertSameBranch(actor, target[0].branch_id);
    if (!canManageRole(actor.role, target[0].role)) return error("Only admins can reset an admin password.", 403);

    const password = temporaryPassword();
    await sql("update users set password_hash = $2, must_change_password = true where id = $1", [
      target[0].id,
      await hashPassword(password),
    ]);
    await sql("delete from sessions where user_id = $1", [target[0].id]);
    return json({ name: target[0].name, temporaryPassword: password });
  } catch (err) {
    if (err instanceof HttpError) return fromError(err, "Could not reset the password.");
    return fromError(err, "Could not reset the password.");
  }
}
