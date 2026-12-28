"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Department, Role, StaffMember } from "@/lib/types";

export default function PeoplePage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [error, setError] = useState("");
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState("");
  const [staffForm, setStaffForm] = useState({
    id: 0,
    name: "",
    email: "",
    password: "",
    role: "staff" as Role,
    departmentId: 0,
    annualEntitlement: 25,
    active: true,
  });
  const [deptForm, setDeptForm] = useState({ id: 0, name: "", maxOffAtOnce: 1 });

  async function load() {
    const [staffData, deptData] = await Promise.all([
      api<{ staff: StaffMember[] }>("/api/staff"),
      api<{ departments: Department[] }>("/api/departments"),
    ]);
    setStaff(staffData.staff);
    setDepartments(deptData.departments);
    if (!staffForm.departmentId && deptData.departments[0]) {
      setStaffForm((current) => ({ ...current, departmentId: deptData.departments[0].id }));
    }
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load people."));
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveStaff(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (staffForm.id) {
        await api(`/api/staff/${staffForm.id}`, {
          method: "PATCH",
          body: JSON.stringify(staffForm),
        });
      } else {
        await api("/api/staff", { method: "POST", body: JSON.stringify(staffForm) });
      }
      setStaffForm({
        id: 0,
        name: "",
        email: "",
        password: "",
        role: "staff",
        departmentId: departments[0]?.id ?? 0,
        annualEntitlement: 25,
        active: true,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save staff.");
    }
  }

  async function saveDepartment(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (deptForm.id) {
        await api(`/api/departments/${deptForm.id}`, {
          method: "PATCH",
          body: JSON.stringify(deptForm),
        });
      } else {
        await api("/api/departments", { method: "POST", body: JSON.stringify(deptForm) });
      }
      setDeptForm({ id: 0, name: "", maxOffAtOnce: 1 });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save department.");
    }
  }

  async function removeDepartment(id: number) {
    setError("");
    try {
      await api(`/api/departments/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete department.");
    }
  }

  function exportCsv(type: string) {
    const params = new URLSearchParams({ year: String(year), type });
    if (month) params.set("month", month);
    window.location.href = `/api/export?${params}`;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">Staff & departments</h2>
        <p className="text-sm text-slate-600">Add people, reset passwords, and set each department’s max off at once.</p>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}

      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">CSV export for payroll / HR</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="tap rounded-xl border border-slate-300 px-3" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            <option value={2026}>2026</option>
            <option value={2027}>2027</option>
          </select>
          <select className="tap rounded-xl border border-slate-300 px-3" value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">Whole year</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Month {i + 1}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => exportCsv("holidays")} className="tap rounded-xl bg-[#0b3a4a] px-3 text-sm font-semibold text-white">
            Holidays CSV
          </button>
          <button type="button" onClick={() => exportCsv("sickness")} className="tap rounded-xl bg-[#0e7490] px-3 text-sm font-semibold text-white">
            Sickness CSV
          </button>
          <button type="button" onClick={() => exportCsv("all")} className="tap rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-slate-200">
            Combined CSV
          </button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={saveDepartment} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h3 className="font-semibold">{deptForm.id ? "Edit department" : "Add department"}</h3>
          <input
            className="tap w-full rounded-xl border border-slate-300 px-3"
            placeholder="Department name"
            value={deptForm.name}
            onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
            required
          />
          <label className="block text-sm">
            Max off at once
            <input
              className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
              type="number"
              min={0}
              value={deptForm.maxOffAtOnce}
              onChange={(e) => setDeptForm({ ...deptForm, maxOffAtOnce: Number(e.target.value) })}
            />
          </label>
          <button type="submit" className="tap w-full rounded-xl bg-[#0e7490] font-semibold text-white">
            Save department
          </button>
          <div className="space-y-2">
            {departments.map((department) => (
              <div key={department.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                <div>
                  <p className="font-medium">{department.name}</p>
                  <p className="text-xs text-slate-500">
                    Max off {department.maxOffAtOnce} · {department.staffCount} active staff
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="text-sm font-semibold text-[#0e7490]"
                    onClick={() =>
                      setDeptForm({ id: department.id, name: department.name, maxOffAtOnce: department.maxOffAtOnce })
                    }
                  >
                    Edit
                  </button>
                  <button type="button" className="text-sm font-semibold text-rose-700" onClick={() => removeDepartment(department.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </form>

        <form onSubmit={saveStaff} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h3 className="font-semibold">{staffForm.id ? "Edit staff" : "Add staff"}</h3>
          <input className="tap w-full rounded-xl border border-slate-300 px-3" placeholder="Name" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} required />
          <input className="tap w-full rounded-xl border border-slate-300 px-3" placeholder="Email" type="email" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} required />
          <input className="tap w-full rounded-xl border border-slate-300 px-3" placeholder={staffForm.id ? "New password (optional)" : "Password"} type="password" value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} required={!staffForm.id} />
          <select className="tap w-full rounded-xl border border-slate-300 px-3" value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as Role })}>
            <option value="staff">Staff</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>
          <select className="tap w-full rounded-xl border border-slate-300 px-3" value={staffForm.departmentId} onChange={(e) => setStaffForm({ ...staffForm, departmentId: Number(e.target.value) })}>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <label className="block text-sm">
            Annual holiday entitlement (days)
            <input className="tap mt-1 w-full rounded-xl border border-slate-300 px-3" type="number" step="0.5" value={staffForm.annualEntitlement} onChange={(e) => setStaffForm({ ...staffForm, annualEntitlement: Number(e.target.value) })} />
          </label>
          {staffForm.id ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={staffForm.active} onChange={(e) => setStaffForm({ ...staffForm, active: e.target.checked })} />
              Active
            </label>
          ) : null}
          <button type="submit" className="tap w-full rounded-xl bg-[#0b3a4a] font-semibold text-white">
            Save staff
          </button>
        </form>
      </section>

      <section className="space-y-2">
        {staff.map((person) => (
          <article key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div>
              <p className="font-semibold">
                {person.name} {!person.active ? <span className="text-xs text-rose-700">Inactive</span> : null}
              </p>
              <p className="text-sm text-slate-600">
                {person.email} · {person.role} · {person.departmentName} · {person.annualEntitlement} days
              </p>
            </div>
            <button
              type="button"
              className="tap rounded-lg px-3 text-sm font-semibold ring-1 ring-slate-200"
              onClick={() =>
                setStaffForm({
                  id: person.id,
                  name: person.name,
                  email: person.email,
                  password: "",
                  role: person.role,
                  departmentId: person.departmentId,
                  annualEntitlement: person.annualEntitlement,
                  active: person.active,
                })
              }
            >
              Edit
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
