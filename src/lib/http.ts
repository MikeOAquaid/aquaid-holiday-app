import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import { HttpError } from "./errors";
import { isAdminRole, isManagerRole, isSuperAdmin, type Role, type SessionUser } from "./types";

export { HttpError };

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function error(message: string, status = 400) {
  return json({ error: message }, status);
}

export function fromError(err: unknown, fallback: string) {
  if (err instanceof HttpError) return error(err.message, err.status);
  return error(err instanceof Error ? err.message : fallback);
}

export async function requireUser(options?: { allowPasswordChange?: boolean }): Promise<SessionUser | NextResponse> {
  const user = await getCurrentUser();
  if (!user) return error("Please sign in.", 401);
  if (user.mustChangePassword && !options?.allowPasswordChange) {
    return error("Set a new password before continuing.", 403);
  }
  return user;
}

export async function requireManager(): Promise<SessionUser | NextResponse> {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!isManagerRole(user.role)) return error("Managers only.", 403);
  return user;
}

export async function requireAdmin(): Promise<SessionUser | NextResponse> {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!isAdminRole(user.role)) return error("Admins only.", 403);
  return user;
}

export async function requireSuperAdmin(): Promise<SessionUser | NextResponse> {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!isSuperAdmin(user.role)) return error("Head Office only.", 403);
  return user;
}

export function isResponse(value: SessionUser | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

export function canManageRole(actor: Role, target: Role): boolean {
  if (actor === "super_admin") return true;
  if (actor === "admin") return target !== "super_admin";
  if (actor === "manager") return target !== "admin" && target !== "super_admin";
  return false;
}
