"use client";

import { FormEvent, useEffect, useState } from "react";
import { PasswordResetPanel } from "@/components/PasswordResetPanel";
import { YearSwitch } from "@/components/YearSwitch";
import { api } from "@/lib/client";
import { isSuperAdmin, type Branch, type Department, type Role, type SessionUser, type StaffMember } from "@/lib/types";

const emptyStaff = {
  id: 0,
  name: "",
  email: "",
  password: "",
  role: "staff" as Role,
  branchId: 0,
  departmentId: 0,
  startDate: "",
  entitlementOverride: "",
  jobTitle: "",
  profileNote: "",
  active: true,
};

export default function PeoplePage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [error, setError] = useState("");
  const [year, setYear] = useState(2027);
  const [exportYear, setExportYear] = useState(2027);
  const [month, setMonth] = useState("");
  const [staffForm, setStaffForm] = useState(emptyStaff);
  const [deptForm, setDeptForm] = useState({ id: 0, name: "", maxOffAtOnce: 1 });

  async function load(nextYear = year) {
    const [me, staffData, deptData] = await Promise.all([
      api<{ user: SessionUser; branches?: Branch[] }>("/api/me"),
      api<{ staff: StaffMember[] }>(`/api/staff?year=${nextYear}`),
      api<{ departments: Department[] }>("/api/departments"),
    ]);
    setUser(me.user);
    setBranches(me.branches ?? []);
    setStaff(staffData.staff);
    setDepartments(deptData.departments);
    const defaultBranchId = me.user.viewBranchId ?? me.user.branchId;
    const branchDepartments = deptData.departments.filter((department) => department.branchId === defaultBranchId);
    if (!staffForm.departmentId && (branchDepartments[0] || deptData.departments[0])) {
      setStaffForm((current) => ({
        ...current,
        branchId: defaultBranchId,
        departmentId: (branchDepartments[0] ?? deptData.departments[0]).id,
      }));
    }
  }

  useEffect(() => {
    load(year).catch((err) => setError(err instanceof Error ? err.message : "Could not load people."));
    // Reload allowances when the holiday year changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  async function saveStaff(event: FormEvent) {
    event.preventDefault();
    setError("");
    const payload = {
      ...staffForm,
      startDate: staffForm.startDate || null,
      entitlementOverride: staffForm.entitlementOverride === "" ? null : Number(staffForm.entitlementOverride),
    };
    try {
      if (staffForm.id) {
        await api(`/api/staff/${staffForm.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await api("/api/staff", { method: "POST", body: JSON.stringify(payload) });
      }
      setStaffForm({
        ...emptyStaff,
        branchId: user?.viewBranchId ?? user?.branchId ?? 0,
        departmentId: departments.find((department) => department.branchId === (user?.viewBranchId ?? user?.branchId))?.id ?? departments[0]?.id ?? 0,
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
        await api(`/api/departments/${deptForm.id}`, { method: "PATCH", body: JSON.stringify(deptForm) });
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
    const params = new URLSearchParams({ year: String(exportYear), type });
    if (month) params.set("month", month);
    window.location.href = `/api/export?${params}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Team & Allowances</h2>
          <p className="text-sm text-slate-600">
            Policy V2.1 allowance is calculated from start date. Override is only for part-time or custom contracts.
          </p>
        </div>
        <YearSwitch year={year} onChange={setYear} />
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <PasswordResetPanel staff={staff} />

      <section className="space-y-2 md:hidden">
        {staff.map((person) => (
          <article key={`card-${person.id}`} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="font-semibold">{person.name}</p>
            <p className="text-sm text-slate-600">
              {person.branchName} · {person.departmentName} · {person.role}
              {person.jobTitle ? ` · ${person.jobTitle}` : ""}
            </p>
            {person.profileNote ? <p className="text-xs text-amber-800">{person.profileNote}</p> : null}
            <p className="mt-2 text-sm">
              Start {person.startDate ?? "not set"} · {person.serviceTier}
            </p>
            <p className="text-sm font-semibold">
              {year} allowance: {person.allowance} days
              {person.entitlementOverride != null ? " · override" : ""}
            </p>
          </article>
        ))}
      </section>

      <section className="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200 md:block">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[#e6f4f7] text-xs uppercase tracking-wide text-slate-600">
            <tr>
                <th className="px-3 py-3">Name</th>
                <th className="px-3 py-3">Branch</th>
                <th className="px-3 py-3">Department</th>
              <th className="px-3 py-3">Start date</th>
              <th className="px-3 py-3">Service tier</th>
              <th className="px-3 py-3">{year} allowance</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((person) => (
              <tr key={person.id} className="border-t border-slate-100">
                <td className="px-3 py-3">
                  <p className="font-semibold">{person.name}</p>
                  <p className="text-xs text-slate-500">
                    {person.role}
                    {person.jobTitle ? ` · ${person.jobTitle}` : ""}
                    {!person.active ? " · inactive" : ""}
                  </p>
                  {person.profileNote ? <p className="text-xs text-amber-800">{person.profileNote}</p> : null}
                </td>
                <td className="px-3 py-3">{person.branchName}</td>
                <td className="px-3 py-3">{person.departmentName}</td>
                <td className="px-3 py-3">{person.startDate ?? "—"}</td>
                <td className="px-3 py-3">{person.serviceTier}</td>
                <td className="px-3 py-3 font-semibold">
                  {person.allowance} days
                  {person.entitlementOverride != null ? " · override" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">CSV export for payroll / HR</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="tap rounded-xl border border-slate-300 px-3" value={exportYear} onChange={(e) => setExportYear(Number(e.target.value))}>
            <option value={2027}>2027</option>
            <option value={2028}>2028</option>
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
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={saveDepartment} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h3 className="font-semibold">{deptForm.id ? "Edit department" : "Add department"}</h3>
          <input className="tap w-full rounded-xl border border-slate-300 px-3" placeholder="Department name" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} required />
          <label className="block text-sm">
            Max off at once
            <input className="tap mt-1 w-full rounded-xl border border-slate-300 px-3" type="number" min={0} value={deptForm.maxOffAtOnce} onChange={(e) => setDeptForm({ ...deptForm, maxOffAtOnce: Number(e.target.value) })} />
          </label>
          <button type="submit" className="tap w-full rounded-xl bg-[#0e7490] font-semibold text-white">Save department</button>
          <div className="space-y-2">
            {departments.map((department) => (
              <div key={department.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                <div>
                  <p className="font-medium">{department.name}</p>
                  <p className="text-xs text-slate-500">Max off {department.maxOffAtOnce} · {department.staffCount} active staff</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="text-sm font-semibold text-[#0e7490]" onClick={() => setDeptForm({ id: department.id, name: department.name, maxOffAtOnce: department.maxOffAtOnce })}>Edit</button>
                  <button type="button" className="text-sm font-semibold text-rose-700" onClick={() => removeDepartment(department.id)}>Delete</button>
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
            {user && isSuperAdmin(user.role) ? <option value="super_admin">Head Office super-admin</option> : null}
          </select>
          {user && isSuperAdmin(user.role) ? (
            <select
              className="tap w-full rounded-xl border border-slate-300 px-3"
              value={staffForm.branchId}
              onChange={(e) => {
                const branchId = Number(e.target.value);
                const nextDepartment = departments.find((department) => department.branchId === branchId);
                setStaffForm({ ...staffForm, branchId, departmentId: nextDepartment?.id ?? 0 });
              }}
            >
              <option value={0}>Choose a branch</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
              ))}
            </select>
          ) : null}
          <select className="tap w-full rounded-xl border border-slate-300 px-3" value={staffForm.departmentId} onChange={(e) => setStaffForm({ ...staffForm, departmentId: Number(e.target.value) })}>
            {departments
              .filter((department) => !staffForm.branchId || department.branchId === staffForm.branchId)
              .map((department) => (
              <option key={department.id} value={department.id}>
                {department.branchName ? `${department.branchName} · ` : ""}{department.name}
              </option>
            ))}
          </select>
          <label className="block text-sm">
            Start date
            <input className="tap mt-1 w-full rounded-xl border border-slate-300 px-3" type="date" value={staffForm.startDate} onChange={(e) => setStaffForm({ ...staffForm, startDate: e.target.value })} />
          </label>
          <label className="block text-sm">
            Entitlement override (optional)
            <input className="tap mt-1 w-full rounded-xl border border-slate-300 px-3" type="number" step="0.5" placeholder="Leave blank to use Policy V2.1" value={staffForm.entitlementOverride} onChange={(e) => setStaffForm({ ...staffForm, entitlementOverride: e.target.value })} />
          </label>
          <input className="tap w-full rounded-xl border border-slate-300 px-3" placeholder="Job title / note" value={staffForm.jobTitle} onChange={(e) => setStaffForm({ ...staffForm, jobTitle: e.target.value })} />
          <input className="tap w-full rounded-xl border border-slate-300 px-3" placeholder="Profile note" value={staffForm.profileNote} onChange={(e) => setStaffForm({ ...staffForm, profileNote: e.target.value })} />
          {staffForm.id ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={staffForm.active} onChange={(e) => setStaffForm({ ...staffForm, active: e.target.checked })} />
              Active
            </label>
          ) : null}
          <button type="submit" className="tap w-full rounded-xl bg-[#0b3a4a] font-semibold text-white">Save staff</button>
        </form>
      </section>

      <section className="space-y-2">
        {staff.map((person) => (
          <article key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div>
              <p className="font-semibold">{person.name}</p>
              <p className="text-sm text-slate-600">
                {person.email} · {person.branchName} · {person.departmentName} · start {person.startDate ?? "not set"} · {person.serviceTier} · {person.allowance} days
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
                  branchId: person.branchId,
                  departmentId: person.departmentId,
                  startDate: person.startDate ?? "",
                  entitlementOverride: person.entitlementOverride == null ? "" : String(person.entitlementOverride),
                  jobTitle: person.jobTitle ?? "",
                  profileNote: person.profileNote ?? "",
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
