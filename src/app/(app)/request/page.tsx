"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SicknessCallout } from "@/components/SicknessCallout";
import { api } from "@/lib/client";
import { countWorkingDays, type DayPortion } from "@/lib/calendar";
import type { AbsenceType, LeaveType, PolicyWarnings, SessionUser } from "@/lib/types";

export default function RequestPage() {
  const router = useRouter();
  const [startDate, setStartDate] = useState("2027-03-15");
  const [endDate, setEndDate] = useState("2027-03-15");
  const [portion, setPortion] = useState<DayPortion>("full");
  const [absenceType, setAbsenceType] = useState<AbsenceType>("holiday");
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [leaveTypeId, setLeaveTypeId] = useState(0);
  const [note, setNote] = useState("");
  const [warnings, setWarnings] = useState<PolicyWarnings | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<SessionUser["role"] | null>(null);
  const [managerName, setManagerName] = useState<string | null>(null);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/me")
      .then((data) => {
        setRole(data.user.role);
        setManagerName(data.user.branchManagerName);
      })
      .catch(() => setRole(null));
    api<{ types: LeaveType[] }>("/api/leave-types")
      .then((data) => {
        setLeaveTypes(data.types);
        const preferred = data.types.find((type) => type.isDefault) ?? data.types[0];
        if (preferred) setLeaveTypeId(preferred.id);
      })
      .catch(() => setLeaveTypes([]));
  }, []);

  const workingDays = useMemo(() => {
    try {
      if (!startDate || !endDate || endDate < startDate) return 0;
      return countWorkingDays(startDate, endDate, startDate === endDate ? portion : "full");
    } catch {
      return 0;
    }
  }, [startDate, endDate, portion]);

  useEffect(() => {
    if (!startDate || !endDate || endDate < startDate) return;
    const params = new URLSearchParams({
      preview: "1",
      startDate,
      endDate,
      portion: startDate === endDate ? portion : "full",
      absenceType,
      leaveTypeId: String(leaveTypeId || ""),
    });
    api<{ warnings: PolicyWarnings }>(`/api/holidays?${params}`)
      .then((data) => setWarnings(data.warnings))
      .catch(() => setWarnings(null));
  }, [startDate, endDate, portion, absenceType, leaveTypeId]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/holidays", {
        method: "POST",
        body: JSON.stringify({
          startDate,
          endDate,
          portion: startDate === endDate ? portion : "full",
          absenceType,
          leaveTypeId,
          note,
        }),
      });
      router.push("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h2 className="text-2xl font-semibold">Request time off</h2>
        <p className="text-sm text-slate-600">
          Type 1 Holiday needs 4 weeks&apos; notice. Type 2 Appointment / Personal Day needs 1 week&apos;s notice.
          Warnings do not block the request.
        </p>
      </div>
      {role === "staff" ? <SicknessCallout managerName={managerName} /> : null}
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <label className="block text-sm font-medium">
          Leave type
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={leaveTypeId}
            onChange={(e) => {
              const nextId = Number(e.target.value);
              setLeaveTypeId(nextId);
              const selected = leaveTypes.find((type) => type.id === nextId);
              setAbsenceType(selected?.name.toLowerCase().includes("appointment") ? "appointment" : "holiday");
            }}
          >
            {leaveTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
                {type.countsAgainstAllowance ? "" : " · does not use holiday allowance"}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Start date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (endDate < e.target.value) setEndDate(e.target.value);
            }}
            required
          />
        </label>
        <label className="block text-sm font-medium">
          End date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </label>
        <fieldset>
          <legend className="text-sm font-medium">Day type</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["full", "am", "pm"] as DayPortion[]).map((value) => (
              <button
                key={value}
                type="button"
                disabled={startDate !== endDate && value !== "full"}
                onClick={() => setPortion(value)}
                className={`tap rounded-xl text-sm font-semibold ring-1 ${
                  portion === value ? "bg-[#0b3a4a] text-white ring-[#0b3a4a]" : "bg-white ring-slate-200"
                } disabled:opacity-40`}
              >
                {value === "full" ? "Full day" : value.toUpperCase()}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-medium">
          Note (optional)
          <textarea
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <p className="rounded-xl bg-[#e6f4f7] px-3 py-2 text-sm">
          This request uses <strong>{workingDays}</strong> working day{workingDays === 1 ? "" : "s"}.
        </p>
        {warnings?.notice ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{warnings.notice}</p> : null}
        {warnings?.july ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{warnings.july}</p> : null}
        {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="tap w-full rounded-xl bg-[#0e7490] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Sending…" : "Submit request"}
        </button>
      </form>
    </div>
  );
}
