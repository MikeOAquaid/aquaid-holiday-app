"use client";

import { useEffect, useState } from "react";
import { absenceTypeLabel, api, portionLabel } from "@/lib/client";
import { formatUkDate } from "@/lib/calendar";
import type { ClashReport, HolidayRequest, PolicyWarnings } from "@/lib/types";

type Approval = HolidayRequest & { clash: ClashReport; warnings: PolicyWarnings };

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ approvals: Approval[] }>("/api/approvals");
    setApprovals(data.approvals);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load approvals."));
  }, []);

  async function review(id: number, decision: "approved" | "declined") {
    setError("");
    try {
      await api(`/api/approvals/${id}`, {
        method: "POST",
        body: JSON.stringify({ decision, note: notes[id] ?? "" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not review.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-semibold">Approvals queue</h2>
        <p className="text-sm text-slate-600">
          Policy V2.1: only one person per department may be off at any time. Warnings can be overridden.
        </p>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {approvals.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 ring-1 ring-slate-200">No pending requests.</p>
      ) : null}
      {approvals.map((item) => (
        <article key={item.id} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0e7490]">{item.departmentName}</p>
            <h3 className="text-lg font-semibold">{item.userName}</h3>
            <p className="text-sm text-slate-600">
              {formatUkDate(item.startDate)}
              {item.endDate !== item.startDate ? ` – ${formatUkDate(item.endDate)}` : ""} · {absenceTypeLabel(item.absenceType, item.leaveTypeName)} ·{" "}
              {portionLabel(item.portion)} · {item.workingDays} day{item.workingDays === 1 ? "" : "s"}
            </p>
            {item.note ? <p className="mt-1 text-sm text-slate-500">{item.note}</p> : null}
          </div>
          {item.clash.hasOverlap ? (
            <div
              className={`rounded-xl p-3 ${
                item.clash.wouldExceedLimit ? "bg-rose-50 ring-1 ring-rose-200" : "bg-amber-50 ring-1 ring-amber-200"
              }`}
            >
              <p className="font-semibold">
                Department clash / overlap warning
                {item.clash.wouldExceedLimit
                  ? ` — approving would exceed the ${item.departmentName} limit of ${item.clash.maxOffAtOnce}`
                  : ` — ${item.departmentName} allows ${item.clash.maxOffAtOnce} off at once`}
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {item.clash.overlappingPeople.map((person) => (
                  <li key={`${person.userId}-${person.startDate}`}>
                    {person.name} is {person.status} {formatUkDate(person.startDate)}
                    {person.endDate !== person.startDate ? ` – ${formatUkDate(person.endDate)}` : ""} (
                    {portionLabel(person.portion)})
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-900">
              No department overlap on these dates. Limit is {item.clash.maxOffAtOnce} off at once.
            </p>
          )}
          {item.warnings.notice ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-200">{item.warnings.notice}</p>
          ) : null}
          {item.warnings.july ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-200">{item.warnings.july}</p>
          ) : null}
          <textarea
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            rows={2}
            placeholder="Optional note to the staff member"
            value={notes[item.id] ?? ""}
            onChange={(e) => setNotes((current) => ({ ...current, [item.id]: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => review(item.id, "approved")}
              className="tap rounded-xl bg-teal-700 font-semibold text-white"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => review(item.id, "declined")}
              className="tap rounded-xl bg-white font-semibold text-rose-700 ring-1 ring-rose-200"
            >
              Decline
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
