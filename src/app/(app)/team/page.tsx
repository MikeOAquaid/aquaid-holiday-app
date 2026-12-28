"use client";

import { useEffect, useMemo, useState } from "react";
import { PasswordResetPanel } from "@/components/PasswordResetPanel";
import { YearSwitch } from "@/components/YearSwitch";
import { api, portionLabel } from "@/lib/client";
import { daysInMonth, formatUkDateShort, monthLabel } from "@/lib/calendar";
import type { Department, HolidayRequest, SicknessRecord, StaffMember } from "@/lib/types";

export default function TeamPage() {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1);
  const [departmentId, setDepartmentId] = useState<number | "all">("all");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [holidays, setHolidays] = useState<HolidayRequest[]>([]);
  const [sickness, setSickness] = useState<SicknessRecord[]>([]);
  const [bankHolidays, setBankHolidays] = useState<Array<{ date: string; name: string }>>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  useEffect(() => {
    api<{ staff: StaffMember[] }>("/api/staff")
      .then((data) => setStaff(data.staff))
      .catch(() => setStaff([]));
  }, []);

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Team calendar</h2>
          <p className="text-sm text-slate-600">Holidays and sickness, with England & Wales bank holidays and clash days.</p>
        </div>
        <YearSwitch year={year} onChange={setYear} />
      </div>
      <PasswordResetPanel staff={staff} />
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
                  Holiday · {holiday.userName} ({holiday.departmentName}) · {holiday.status} · {portionLabel(holiday.portion)}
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
