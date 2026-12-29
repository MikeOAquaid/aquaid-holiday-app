"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { YearSwitch } from "@/components/YearSwitch";
import { api, portionLabel } from "@/lib/client";
import { formatUkDate } from "@/lib/calendar";
import {
  isManagerRole,
  type DayPortion,
  type SessionUser,
  type SicknessRecord,
  type SicknessType,
  type StaffMember,
} from "@/lib/types";

const emptyForm = {
  userId: 0,
  startDate: "2027-01-04",
  endDate: "2027-01-04",
  ongoing: false,
  portion: "full" as DayPortion,
  sicknessTypeId: 0,
  notes: "",
  fitNote: false,
  selfCertification: false,
  returnToWork: false,
};

export default function SicknessPage() {
  const router = useRouter();
  const [year, setYear] = useState(2027);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [records, setRecords] = useState<SicknessRecord[]>([]);
  const [types, setTypes] = useState<SicknessType[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newTypeName, setNewTypeName] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [staffData, sicknessData, typeData] = await Promise.all([
      api<{ staff: StaffMember[] }>("/api/staff"),
      api<{ records: SicknessRecord[] }>(`/api/sickness?year=${year}`),
      api<{ types: SicknessType[] }>("/api/sickness-types?includeInactive=1"),
    ]);
    const activeStaff = staffData.staff.filter((person) => person.active);
    setStaff(activeStaff);
    setRecords(sicknessData.records);
    setTypes(typeData.types);
    setForm((current) => ({
      ...current,
      userId: current.userId || activeStaff[0]?.id || 0,
      sicknessTypeId: current.sicknessTypeId || typeData.types.find((type) => type.active)?.id || 0,
    }));
  }

  useEffect(() => {
    api<{ user: SessionUser }>("/api/me")
      .then((data) => {
        if (!isManagerRole(data.user.role)) router.replace("/home");
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load sickness."));
    // Reload when the holiday year changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const payload = {
      ...form,
      endDate: form.ongoing ? null : form.endDate,
    };
    try {
      if (editingId) {
        await api(`/api/sickness/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await api("/api/sickness", { method: "POST", body: JSON.stringify(payload) });
      }
      setEditingId(null);
      setForm((current) => ({ ...emptyForm, userId: current.userId, sicknessTypeId: current.sicknessTypeId }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    }
  }

  function edit(record: SicknessRecord) {
    setEditingId(record.id);
    setForm({
      userId: record.userId,
      startDate: record.startDate,
      endDate: record.endDate ?? record.startDate,
      ongoing: record.ongoing,
      portion: record.portion,
      sicknessTypeId: record.sicknessTypeId,
      notes: record.notes ?? "",
      fitNote: record.fitNote,
      selfCertification: record.selfCertification,
      returnToWork: record.returnToWork,
    });
  }

  async function remove(id: number) {
    setError("");
    try {
      await api(`/api/sickness/${id}`, { method: "DELETE" });
      if (editingId === id) setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    }
  }

  async function addType(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const data = await api<{ type: SicknessType }>("/api/sickness-types", {
        method: "POST",
        body: JSON.stringify({ name: newTypeName }),
      });
      setNewTypeName("");
      setForm((current) => ({ ...current, sicknessTypeId: data.type.id }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the sickness type.");
    }
  }

  async function setTypeActive(id: number, active: boolean) {
    setError("");
    try {
      await api(`/api/sickness-types/${id}`, { method: "PATCH", body: JSON.stringify({ active }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the sickness type.");
    }
  }

  const selectableTypes = types.filter((type) => type.active || type.id === form.sicknessTypeId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Sickness management</h2>
          <p className="text-sm text-slate-600">
            Log, edit, or delete sickness for anyone in this branch. Sickness never uses holiday entitlement.
          </p>
        </div>
        <YearSwitch year={year} onChange={setYear} />
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">{editingId ? "Edit sickness record" : "Log sickness for an employee"}</h3>
        <label className="text-sm font-medium">
          Staff member
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={form.userId}
            onChange={(e) => setForm({ ...form, userId: Number(e.target.value) })}
            disabled={Boolean(editingId)}
          >
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} · {person.departmentName}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Sickness type
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={form.sicknessTypeId}
            onChange={(e) => setForm({ ...form, sicknessTypeId: Number(e.target.value) })}
          >
            {selectableTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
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
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
        </label>
        <label className="text-sm font-medium">
          End date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={form.endDate}
            disabled={form.ongoing}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={form.ongoing}
            onChange={(e) => setForm({ ...form, ongoing: e.target.checked })}
          />
          Ongoing / open-ended
        </label>
        <label className="text-sm font-medium">
          Portion
          <select
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            value={form.portion}
            onChange={(e) => setForm({ ...form, portion: e.target.value as DayPortion })}
          >
            <option value="full">Full day</option>
            <option value="am">AM half day</option>
            <option value="pm">PM half day</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={form.fitNote} onChange={(e) => setForm({ ...form, fitNote: e.target.checked })} />
          Fit Note received
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={form.selfCertification}
            onChange={(e) => setForm({ ...form, selfCertification: e.target.checked })}
          />
          Self-certification completed
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={form.returnToWork}
            onChange={(e) => setForm({ ...form, returnToWork: e.target.checked })}
          />
          Return-to-work discussion completed
        </label>
        <p className="rounded-xl bg-[#e6f4f7] px-3 py-2 text-sm md:col-span-2">
          Policy reminder: for multi-day sickness, staff should update their manager every day by 13:00. A Fit Note is required when absence spans more than 7 calendar days.
        </p>
        <label className="text-sm font-medium md:col-span-2">
          Notes
          <textarea
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </label>
        <button type="submit" className="tap rounded-xl bg-[#0e7490] font-semibold text-white md:col-span-2">
          {editingId ? "Update sickness record" : "Log sickness"}
        </button>
      </form>

      <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Sickness types</h3>
        <form onSubmit={addType} className="flex flex-wrap gap-2">
          <input
            className="tap min-w-[12rem] flex-1 rounded-xl border border-slate-300 px-3"
            placeholder="Add a sickness type"
            value={newTypeName}
            onChange={(e) => setNewTypeName(e.target.value)}
          />
          <button type="submit" className="tap rounded-xl bg-[#0b3a4a] px-4 text-sm font-semibold text-white">
            Add type
          </button>
        </form>
        <ul className="space-y-2">
          {types.map((type) => (
            <li key={type.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {type.name}
                {type.active ? "" : " · inactive"}
              </span>
              {type.name !== "Other" ? (
                <button
                  type="button"
                  className="text-sm font-semibold text-[#0e7490]"
                  onClick={() => setTypeActive(type.id, !type.active)}
                >
                  {type.active ? "Deactivate" : "Reactivate"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-3">
        {records.map((record) => (
          <article key={record.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{record.userName}</p>
                <p className="text-sm text-slate-600">
                  {record.departmentName} · {record.category} · {portionLabel(record.portion)}
                </p>
                <p className="text-sm">
                  {formatUkDate(record.startDate)}
                  {record.ongoing ? " – ongoing" : record.endDate ? ` – ${formatUkDate(record.endDate)}` : ""}
                </p>
                {record.fitNoteRequired ? (
                  <p className="mt-2 inline-flex rounded-full bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">
                    Fit Note required (&gt;7 days)
                  </p>
                ) : null}
                {record.notes ? <p className="mt-1 text-sm text-slate-500">{record.notes}</p> : null}
                <p className="mt-1 text-xs text-slate-500">
                  Fit note: {record.fitNote ? "yes" : "no"} · Self-certification: {record.selfCertification ? "yes" : "no"} · Return to work: {record.returnToWork ? "yes" : "no"}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => edit(record)} className="tap rounded-lg px-3 text-sm font-semibold ring-1 ring-slate-200">
                  {record.ongoing ? "Edit / close" : "Edit"}
                </button>
                <button type="button" onClick={() => remove(record.id)} className="tap rounded-lg px-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200">
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
