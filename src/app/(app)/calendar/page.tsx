"use client";

import { useEffect, useMemo, useState } from "react";
import { YearSwitch } from "@/components/YearSwitch";
import { api, portionLabel } from "@/lib/client";
import { daysInMonth, formatUkDateShort, monthLabel } from "@/lib/calendar";
import type { Department, HolidayRequest } from "@/lib/types";

export default function CalendarPage() {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1);
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [holidays, setHolidays] = useState<HolidayRequest[]>([]);
  const [bankHolidays, setBankHolidays] = useState<Array<{ date: string; name: string }>>([]);

  useEffect(() => {
    const params = new URLSearchParams({ year: String(year) });
    if (departmentId) params.set("departmentId", String(departmentId));
    api<{
      departmentId: number;
      departments: Department[];
      holidays: HolidayRequest[];
      bankHolidays: Array<{ date: string; name: string }>;
    }>(`/api/calendar?${params}`).then((data) => {
      setDepartments(data.departments);
      setDepartmentId(data.departmentId);
      setHolidays(data.holidays);
      setBankHolidays(data.bankHolidays);
    });
  }, [year, departmentId]);

  const days = useMemo(() => {
    const count = daysInMonth(year, month);
    return Array.from({ length: count }, (_, i) => {
      const date = `${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
      return {
        date,
        bank: bankHolidays.find((h) => h.date === date),
        people: holidays.filter((h) => h.startDate <= date && h.endDate >= date),
      };
    });
  }, [year, month, holidays, bankHolidays]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Department calendar</h2>
          <p className="text-sm text-slate-600">Approved holidays only. Colleague sickness is never shown here.</p>
        </div>
        <YearSwitch year={year} onChange={setYear} />
      </div>
      <div className="flex flex-wrap gap-2">
        {departments.length > 1
          ? departments.map((department) => (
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
            ))
          : null}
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
      <div className="grid gap-2">
        {days.map((day) => (
          <div
            key={day.date}
            className={`rounded-xl p-3 ring-1 ${day.bank ? "bg-cyan-50 ring-cyan-200" : "bg-white ring-slate-200"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{formatUkDateShort(day.date)}</p>
              {day.bank ? <span className="text-xs font-semibold text-cyan-800">{day.bank.name}</span> : null}
            </div>
            {day.people.length === 0 ? (
              <p className="mt-1 text-sm text-slate-400">No approved holiday</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {day.people.map((person) => (
                  <li key={`${person.id}-${day.date}`}>
                    {person.userName} · {portionLabel(person.portion)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
