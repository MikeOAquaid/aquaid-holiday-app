"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { InstallTip } from "@/components/InstallTip";
import { SicknessCallout } from "@/components/SicknessCallout";
import { YearSwitch } from "@/components/YearSwitch";
import { absenceTypeLabel, api, portionLabel, statusClass } from "@/lib/client";
import { formatUkDate } from "@/lib/calendar";
import type { Allowance, HolidayRequest, SessionUser } from "@/lib/types";

export default function HomePage() {
  const [year, setYear] = useState(2027);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const [requests, setRequests] = useState<HolidayRequest[]>([]);
  const [error, setError] = useState("");

  async function load(nextYear = year) {
    const data = await api<{ user: SessionUser; allowance: Allowance; requests: HolidayRequest[] }>(
      `/api/me?year=${nextYear}`,
    );
    setUser(data.user);
    setAllowance(data.allowance);
    setRequests(data.requests);
  }

  useEffect(() => {
    load(year).catch((err) => setError(err instanceof Error ? err.message : "Could not load."));
    // Reload when the holiday year changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  async function cancel(id: number) {
    await api(`/api/holidays/${id}/cancel`, { method: "POST" });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Hello{user ? `, ${user.name.split(" ")[0]}` : ""}</h2>
          <p className="text-sm text-slate-600">
            Your January–December holiday allowance{user ? ` for ${user.branchName}` : ""}.
          </p>
        </div>
        <YearSwitch year={year} onChange={setYear} />
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <InstallTip dismissible />
      {user?.role === "staff" ? <SicknessCallout compact managerName={user.branchManagerName} /> : null}
      <p>
        <Link href="/set-password" className="text-sm font-semibold text-[#0e7490] underline">
          Change password
        </Link>
      </p>
      {allowance ? (
        <>
          <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-sm text-slate-600">{allowance.policyNote}</p>
            <p className="mt-2 text-sm">
              Start date: <strong>{allowance.startDate ?? "Not set"}</strong>
              {" · "}
              Service tier: <strong>{allowance.serviceTier}</strong>
              {" · "}
              {year} allowance: <strong>{allowance.entitlement} days</strong>
              {allowance.overrideDays != null ? " (override)" : ""}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Allowance", allowance.entitlement],
              ["Approved", allowance.approved],
              ["Pending", allowance.pending],
              ["Remaining", allowance.remaining],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
                <p className="text-xs text-slate-500">days</p>
              </div>
            ))}
          </div>
          {allowance.leaveByType.length > 0 ? (
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <h3 className="font-semibold">Leave by type in {year}</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {allowance.leaveByType.map((item) => (
                  <li key={item.leaveTypeId}>
                    {item.name}: <strong>{item.days}</strong> day{item.days === 1 ? "" : "s"}
                    {item.countsAgainstAllowance ? "" : " · not taken from holiday allowance"}
                  </li>
                ))}
              </ul>
              {allowance.otherLeaveDays > 0 ? (
                <p className="mt-2 text-sm text-slate-600">
                  Other leave this year: <strong>{allowance.otherLeaveDays}</strong> day
                  {allowance.otherLeaveDays === 1 ? "" : "s"} (tracked separately).
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
      <div className="flex gap-3">
        <Link href="/request" className="tap inline-flex items-center rounded-xl bg-[#0e7490] px-4 font-semibold text-white">
          Request holiday
        </Link>
        <Link href="/calendar" className="tap inline-flex items-center rounded-xl bg-white px-4 font-semibold ring-1 ring-slate-200">
          Department calendar
        </Link>
      </div>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Your requests in {year}</h3>
        <div className="mt-3 space-y-3">
          {requests.length === 0 ? <p className="text-sm text-slate-500">No holiday requests for this year yet.</p> : null}
          {[...requests]
            .sort((a, b) => {
              if (a.status === "pending" && b.status !== "pending") return -1;
              if (b.status === "pending" && a.status !== "pending") return 1;
              return b.startDate.localeCompare(a.startDate);
            })
            .map((request) => (
            <article key={request.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">
                    {formatUkDate(request.startDate)}
                    {request.endDate !== request.startDate ? ` – ${formatUkDate(request.endDate)}` : ""}
                  </p>
                  <p className="text-sm text-slate-600">
                    {absenceTypeLabel(request.absenceType, request.leaveTypeName)} · {portionLabel(request.portion)} · {request.workingDays} working day
                    {request.workingDays === 1 ? "" : "s"}
                  </p>
                  {request.note ? <p className="mt-1 text-sm text-slate-500">{request.note}</p> : null}
                  {request.reviewNote ? <p className="mt-1 text-sm text-slate-500">Manager: {request.reviewNote}</p> : null}
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ring-1 ${statusClass(request.status)}`}>
                  {request.status}
                </span>
              </div>
              {request.status === "pending" ? (
                <button
                  type="button"
                  onClick={() => cancel(request.id)}
                  className="tap mt-3 rounded-lg px-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200"
                >
                  Cancel request
                </button>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
