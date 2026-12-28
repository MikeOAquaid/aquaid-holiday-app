"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Department } from "@/lib/types";

type Overview = {
  branches: Array<{ id: number; name: string; slug: string }>;
  branch: { id: number; name: string };
  departments: Department[];
  staffCount: number;
  pendingHolidays: number;
  ongoingSickness: number;
  futureBranches: string[];
};

export default function BranchPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  async function load() {
    const overview = await api<Overview>("/api/admin/overview");
    setData(overview);
    setName(overview.branch.name);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load branch overview."));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaved("");
    try {
      await api("/api/admin/overview", { method: "PATCH", body: JSON.stringify({ branchName: name }) });
      setSaved("Branch name updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    }
  }

  if (!data) return <p className="text-slate-500">{error || "Loading branch overview…"}</p>;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-semibold">Branch overview</h2>
        <p className="text-sm text-slate-600">Admin view for the Birmingham pilot, ready for more AquAid branches later.</p>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {saved ? <p className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-800">{saved}</p> : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Active staff", data.staffCount],
          ["Departments", data.departments.length],
          ["Pending holidays", data.pendingHolidays],
          ["Ongoing sickness", data.ongoingSickness],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <form onSubmit={save} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Branch settings</h3>
        <label className="mt-3 block text-sm">
          Branch name
          <input className="tap mt-1 w-full rounded-xl border border-slate-300 px-3" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" className="tap mt-3 rounded-xl bg-[#0e7490] px-4 font-semibold text-white">
          Save settings
        </button>
      </form>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Departments</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {data.departments.map((department) => (
            <li key={department.id}>
              {department.name} · max off {department.maxOffAtOnce} · {department.staffCount} staff
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Branches in the database</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {data.branches.map((branch) => (
            <li key={branch.id}>
              {branch.name} ({branch.slug})
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-500">
          Schema is ready for {data.futureBranches.join(", ")} without rewriting tables.
        </p>
      </section>
    </div>
  );
}
