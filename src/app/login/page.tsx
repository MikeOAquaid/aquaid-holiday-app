"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { InstallTip } from "@/components/InstallTip";
import { api } from "@/lib/client";

const PILOT = [
  {
    role: "Head Office",
    name: "Michael O'Donoghue",
    email: "mikeo@aquaidwatercoolers.co.uk",
    password: "AquAidAdmin1",
  },
  {
    role: "Manager",
    name: "Andrew Sutherland",
    email: "andrew.sutherland@aquaid.test",
    password: "AquAidManager1",
  },
  {
    role: "Liverpool Manager",
    name: "Neil Roberts",
    email: "neil.roberts@aquaidwatercoolers.co.uk",
    password: "AquAidStaff1",
  },
  {
    role: "Staff",
    name: "Marc Newman",
    email: "marc.newman@aquaid.test",
    password: "AquAidStaff1",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<{ user: { role: string; mustChangePassword?: boolean } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (data.user.mustChangePassword) {
        router.replace("/set-password");
        return;
      }
      router.replace(data.user.role === "staff" ? "/home" : "/approvals");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  function fill(account: (typeof PILOT)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError("");
  }

  return (
    <div className="min-h-screen bg-[#0b3d4c] px-4 py-8 text-white">
      <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl bg-white p-5 text-[#163044] shadow-xl md:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0e7490]">AquAid Holidays</p>
          <h1 className="mt-2 text-3xl font-semibold">AquAid Holidays</h1>
          <p className="mt-2 text-sm text-slate-600">
            Request leave, check department cover, and keep sickness records in one place. Built for phones on the
            road and desktops in the office.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 md:hidden">
            {PILOT.map((account) => (
              <button
                key={`chip-${account.email}`}
                type="button"
                onClick={() => fill(account)}
                className="tap rounded-xl bg-[#e6f4f7] px-2 text-xs font-semibold text-[#0b3a4a]"
              >
                {account.role === "Liverpool Manager" ? "Liverpool" : account.role}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="mt-4 space-y-4 md:mt-6">
            <label className="block text-sm font-medium">
              Email
              <input
                className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input
                className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
            <button
              type="submit"
              disabled={busy}
              className="tap w-full rounded-xl bg-[#0e7490] px-4 font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <div className="mt-4">
            <InstallTip defaultOpen />
          </div>
        </section>

        <aside className="rounded-3xl border border-white/15 bg-white/10 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100">Pilot Test Accounts</p>
          <p className="mt-2 text-sm text-cyan-50">Tap a role to fill the form, then sign in.</p>
          <div className="mt-4 space-y-3">
            {PILOT.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => fill(account)}
                className="tap w-full rounded-2xl bg-white px-4 py-3 text-left text-[#163044]"
              >
                <span className="text-xs font-semibold uppercase tracking-wide text-[#0e7490]">{account.role}</span>
                <span className="mt-1 block font-semibold">{account.name}</span>
                <span className="block text-sm text-slate-600">{account.email}</span>
                <span className="block text-sm text-slate-500">{account.password}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-cyan-100">
            Other Birmingham and Liverpool staff use the same staff password: AquAidStaff1. Each branch only sees its own people.
          </p>
        </aside>
      </div>
    </div>
  );
}
