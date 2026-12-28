"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { StaffMember } from "@/lib/types";

export function PasswordResetPanel({ staff }: { staff: StaffMember[] }) {
  const [issued, setIssued] = useState<{ name: string; temporaryPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  async function reset(person: StaffMember) {
    setError("");
    setCopied(false);
    setBusyId(person.id);
    try {
      const data = await api<{ name: string; temporaryPassword: string }>(`/api/staff/${person.id}/reset-password`, {
        method: "POST",
      });
      setIssued(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset the password.");
    } finally {
      setBusyId(null);
    }
  }

  async function copy() {
    if (!issued) return;
    await navigator.clipboard.writeText(issued.temporaryPassword);
    setCopied(true);
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <div>
        <h3 className="font-semibold">Staff passwords</h3>
        <p className="text-sm text-slate-600">
          Reset a password to a one-time temporary password. Tell or text it to the staff member. They must choose a new password when they next sign in.
        </p>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {issued ? (
        <div className="rounded-xl bg-[#e6f4f7] p-3">
          <p className="text-sm font-semibold">Temporary password for {issued.name}</p>
          <p className="mt-1 font-mono text-lg">{issued.temporaryPassword}</p>
          <p className="mt-1 text-xs text-slate-600">Shown once. Copy it now and pass it on.</p>
          <button type="button" onClick={copy} className="tap mt-2 rounded-lg bg-[#0b3d4c] px-3 text-sm font-semibold text-white">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : null}
      <div className="space-y-2">
        {staff.filter((person) => person.active).map((person) => (
          <article key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2">
            <div>
              <p className="font-medium">{person.name}</p>
              <p className="text-xs text-slate-500">
                {person.email} · {person.branchName} · {person.departmentName}
              </p>
            </div>
            <button
              type="button"
              disabled={busyId === person.id}
              onClick={() => reset(person)}
              className="tap rounded-lg px-3 text-sm font-semibold text-[#0e7490] ring-1 ring-slate-200 disabled:opacity-60"
            >
              {busyId === person.id ? "Resetting…" : "Reset password"}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
