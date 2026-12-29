export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
    credentials: "include",
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

export function portionLabel(portion: string): string {
  if (portion === "am") return "AM half day";
  if (portion === "pm") return "PM half day";
  return "Full day";
}

export function absenceTypeLabel(absenceType: string, leaveTypeName?: string | null): string {
  if (leaveTypeName) return leaveTypeName;
  return absenceType === "appointment" ? "Appointment / Personal Day" : "Holiday";
}

export function statusClass(status: string): string {
  if (status === "approved") return "bg-teal-50 text-teal-800 ring-teal-200";
  if (status === "pending") return "bg-amber-50 text-amber-900 ring-amber-200";
  if (status === "declined") return "bg-rose-50 text-rose-800 ring-rose-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}
