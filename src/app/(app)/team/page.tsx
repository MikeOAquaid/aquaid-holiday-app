"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { PasswordResetPanel } from "@/components/PasswordResetPanel";
import { YearSwitch } from "@/components/YearSwitch";
import { api, portionLabel } from "@/lib/client";
import { daysInMonth, formatUkDate, formatUkDateShort, monthLabel, type DayPortion } from "@/lib/calendar";
import type { Department, HolidayRequest, LeaveType, SicknessRecord, StaffMember } from "@/lib/types";

export default function TeamPage() {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1);
  const [departmentId, setDepartmentId] = useState<number | "all">("all");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [holidays, setHolidays] = useState<HolidayRequest[]>([]);
  const [sickness, setSickness] = useState<SicknessRecord[]>([]);
  const [bankHolidays, setBankHolidays] = useState<Array<{ date: string; name: string }>>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [teamLeave, setTeamLeave] = useState<HolidayRequest[]>([]);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newLeaveType, setNewLeaveType] = useState("");
  const [countsAgainstAllowance, setCountsAgainstAllowance] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    userId: 0,
    startDate: "2027-03-15",
    endDate: "2027-03-15",
    portion: "full" as DayPortion,
    leaveTypeId: 0,
    note: "",
  });

  async function loadStaffAndTypes() {
    const [staffData, typeData, leaveData] = await Promise.all([
      api<{ staff: StaffMember[] }>("/api/staff"),
      api<{ types: LeaveType[] }>("/api/leave-types?includeInactive=1"),
      api<{ requests: HolidayRequest[] }>(`/api/holidays?year=${year}&scope=team`),
    ]);
    const activeStaff = staffData.staff.filter((person) => person.active);
    setStaff(staffData.staff);
    setLeaveTypes(typeData.types);
    setTeamLeave(leaveData.requests);
    setLeaveForm((current) => ({
      ...current,
      userId: current.userId || activeStaff[0]?.id || 0,
      leaveTypeId: current.leaveTypeId || typeData.types.find((type) => type.isDefault)?.id || typeData.types[0]?.id || 0,
    }));
  }

  useEffect(() => {
    loadStaffAndTypes().catch((err) => setError(err instanceof Error ? err.message : "Could not load team leave."));
    // Reload manager leave tools when the year changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  useEffect(() => {
    const params = new URLSearchParams({ year: String(year) });
    if (departmentId !== "all") params.set("departmentId", String(departmentId));
    api<{
      departments: Department[];
      holidays: HolidayRequest[];
      sickness: SicknessRecord[];
      bankHolidays: Array<{ date: string; name: string }>;
    }>(`/api/team-calendar?${params}`).then((data) => {
      setDepartments(data.departments);
      setHolidays(data.holidays);
      setSickness(data.sickness);
      setBankHolidays(data.bankHolidays);
    });
  }, [year, departmentId]);

  const days = useMemo(() => {
    const count = daysInMonth(year, month);
    return Array.from({ length: count }, (_, i) => {
      const date = `${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
      const dayHolidays = holidays.filter((h) => h.startDate <= date && h.endDate >= date);
      const daySickness = sickness.filter((s) => {
        const end = s.ongoing || !s.endDate ? "9999-12-31" : s.endDate;
        return s.startDate <= date && end >= date;
      });
      const byDept = new Map<string, number>();
      for (const holiday of dayHolidays.filter((h) => h.status === "approved" || h.status === "pending")) {
        byDept.set(holiday.departmentName, (byDept.get(holiday.departmentName) ?? 0) + 1);
      }
      const clash = departments.some((department) => (byDept.get(department.name) ?? 0) > department.maxOffAtOnce);
      return {
        date,
        bank: bankHolidays.find((h) => h.date === date),
        holidays: dayHolidays,
        sickness: daySickness,
        clash,
      };
    });
  }, [year, month, holidays, sickness, bankHolidays, departments]);

  async function saveLeave(event: FormEvent) {
    event.preventDefault();
    setError("");
    const payload = {
      ...leaveForm,
      portion: leaveForm.startDate === leaveForm.endDate ? leaveForm.portion : "full",
    };
    try {
      if (editingId) {
        await api(`/api/holidays/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await api("/api/holidays", { method: "POST", body: JSON.stringify(payload) });
      }
      setEditingId(null);
      setLeaveForm((current) => ({ ...current, note: "" }));
      await loadStaffAndTypes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save leave.");
    }
  }

  async function removeLeave(id: number) {
    setError("");
    try {
      await api(`/api/holidays/${id}`, { method: "DELETE" });
      if (editingId === id) setEditingId(null);
      await loadStaffAndTypes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete leave.");
    }
  }

  async function addLeaveType(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const data = await api<{ type: LeaveType }>("/api/leave-types", {
        method: "POST",
        body: JSON.stringify({ name: newLeaveType, countsAgainstAllowance }),
      });
      setNewLeaveType("");
      setCountsAgainstAllowance(false);
      setLeaveForm((current) => ({ ...current, leaveTypeId: data.type.id }));
      await loadStaffAndTypes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the leave type.");
    }
  }

  async function setLeaveTypeActive(id: number, active: boolean) {
    setError("");
    try {
      await api(`/api/leave-types/${id}`, { method: "PATCH", body: JSON.stringify({ active }) });
      await loadStaffAndTypes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the leave type.");
    }
  }

  const activeStaff = staff.filter((person) => person.active);
  const selectableLeaveTypes = leaveTypes.filter((type) => type.active || type.id === leaveForm.leaveTypeId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Team calendar</h2>
          <p className="text-sm text-slate-600">Holidays and sickness, with England & Wales bank holidays and clash days.</p>
        </div>
        <YearSwitch year={year} onChange={setYear} />
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <PasswordResetPanel staff={staff} />
      <form onSubmit={saveLeave} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">{editingId ? "Edit leave entry" : "Add leave for an employee"}</h3>
        <p className="text-sm text-slate-600 md:col-span-2">
          Manager-entered leave is saved as approved and does not send a notification email.
        </p>
        <label className="text-sm font-medium">
          Employee
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={leaveForm.userId}
            onChange={(e) => setLeaveForm({ ...leaveForm, userId: Number(e.target.value) })}
            disabled={Boolean(editingId)}
          >
            {activeStaff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} · {person.departmentName}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Leave type
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={leaveForm.leaveTypeId}
            onChange={(e) => setLeaveForm({ ...leaveForm, leaveTypeId: Number(e.target.value) })}
          >
            {selectableLeaveTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
                {type.countsAgainstAllowance ? "" : " · does not use holiday allowance"}
                {type.active ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Start date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={leaveForm.startDate}
            onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
          />
        </label>
        <label className="text-sm font-medium">
          End date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={leaveForm.endDate}
            onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
          />
        </label>
        <label className="text-sm font-medium">
          Portion
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={leaveForm.portion}
            onChange={(e) => setLeaveForm({ ...leaveForm, portion: e.target.value as DayPortion })}
          >
            <option value="full">Full day</option>
            <option value="am">AM half day</option>
            <option value="pm">PM half day</option>
          </select>
        </label>
        <label className="text-sm font-medium md:col-span-2">
          Notes
          <textarea
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            rows={2}
            value={leaveForm.note}
            onChange={(e) => setLeaveForm({ ...leaveForm, note: e.target.value })}
          />
        </label>
        <button type="submit" className="tap rounded-xl bg-[#0e7490] font-semibold text-white md:col-span-2">
          {editingId ? "Update leave" : "Save approved leave"}
        </button>
      </form>
      <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Leave types</h3>
        <form onSubmit={addLeaveType} className="flex flex-wrap items-center gap-2">
          <input
            className="tap min-w-[12rem] flex-1 rounded-xl border border-slate-300 px-3"
            placeholder="Add a leave type"
            value={newLeaveType}
            onChange={(e) => setNewLeaveType(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={countsAgainstAllowance}
              onChange={(e) => setCountsAgainstAllowance(e.target.checked)}
            />
            Counts against holiday allowance
          </label>
          <button type="submit" className="tap rounded-xl bg-[#0b3a4a] px-4 text-sm font-semibold text-white">
            Add type
          </button>
        </form>
        <ul className="space-y-2">
          {leaveTypes.map((type) => (
            <li key={type.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {type.name}
                {type.countsAgainstAllowance ? " · uses allowance" : " · tracked separately"}
                {type.active ? "" : " · inactive"}
              </span>
              {!type.isDefault ? (
                <button
                  type="button"
                  className="text-sm font-semibold text-[#0e7490]"
                  onClick={() => setLeaveTypeActive(type.id, !type.active)}
                >
                  {type.active ? "Deactivate" : "Reactivate"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold">Leave entries in {year}</h3>
        {teamLeave.map((entry) => (
          <article key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div>
              <p className="font-semibold">{entry.userName}</p>
              <p className="text-sm text-slate-600">
                {entry.leaveTypeName} · {formatUkDate(entry.startDate)}
                {entry.endDate !== entry.startDate ? ` – ${formatUkDate(entry.endDate)}` : ""} · {portionLabel(entry.portion)} · {entry.status}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="tap rounded-lg px-3 text-sm font-semibold ring-1 ring-slate-200"
                onClick={() => {
                  setEditingId(entry.id);
                  setLeaveForm({
                    userId: entry.userId,
                    startDate: entry.startDate,
                    endDate: entry.endDate,
                    portion: entry.portion,
                    leaveTypeId: entry.leaveTypeId,
                    note: entry.note ?? "",
                  });
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="tap rounded-lg px-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200"
                onClick={() => removeLeave(entry.id)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </section>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDepartmentId("all")}
          className={`tap rounded-full px-3 text-sm font-semibold ring-1 ${
            departmentId === "all" ? "bg-[#0b3a4a] text-white ring-[#0b3a4a]" : "bg-white ring-slate-200"
          }`}
        >
          All departments
        </button>
        {departments.map((department) => (
          <button
            key={department.id}
            type="button"
            onClick={() => setDepartmentId(department.id)}
            className={`tap rounded-full px-3 text-sm font-semibold ring-1 ${
              departmentId === department.id ? "bg-[#0b3a4a] text-white ring-[#0b3a4a]" : "bg-white ring-slate-200"
            }`}
          >
            {department.name}
          </button>
        ))}
        <select
          className="tap rounded-xl border border-slate-300 bg-white px-3"
          value={month}
          onChange={(e) => setMonth(Number(e.target.value))}
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {monthLabel(year, i + 1)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-3 text-xs">
        <span className="rounded-full bg-teal-50 px-2 py-1 text-teal-800">Holiday</span>
        <span className="rounded-full bg-rose-50 px-2 py-1 text-rose-800">Sickness</span>
        <span className="rounded-full bg-cyan-50 px-2 py-1 text-cyan-800">Bank holiday</span>
        <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">Department clash</span>
      </div>
      <div className="grid gap-2">
        {days.map((day) => (
          <div
            key={day.date}
            className={`rounded-xl p-3 ring-1 ${
              day.clash ? "bg-amber-50 ring-amber-300" : day.bank ? "bg-cyan-50 ring-cyan-200" : "bg-white ring-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{formatUkDateShort(day.date)}</p>
              <div className="flex gap-2 text-xs font-semibold">
                {day.bank ? <span className="text-cyan-800">{day.bank.name}</span> : null}
                {day.clash ? <span className="text-amber-900">Clash</span> : null}
              </div>
            </div>
            <ul className="mt-2 space-y-1 text-sm">
              {day.holidays.map((holiday) => (
                <li key={`h-${holiday.id}`} className="text-teal-900">
                  {holiday.leaveTypeName} · {holiday.userName} ({holiday.departmentName}) · {holiday.status} · {portionLabel(holiday.portion)}
                </li>
              ))}
              {day.sickness.map((record) => (
                <li key={`s-${record.id}`} className="text-rose-800">
                  Sickness · {record.userName} ({record.departmentName}) · {record.category}
                  {record.ongoing ? " · ongoing" : ""}
                </li>
              ))}
              {day.holidays.length === 0 && day.sickness.length === 0 ? (
                <li className="text-slate-400">No absences</li>
              ) : null}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
