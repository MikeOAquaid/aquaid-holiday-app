"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import type { SessionUser } from "@/lib/types";

export default function SetPasswordPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/me")
      .then((data) => setUser(data.user))
      .catch(() => router.replace("/login"));
  }, [router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      router.replace("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the password.");
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return <div className="grid min-h-screen place-items-center text-slate-500">Loading AquAid…</div>;
  }

  const forced = user.mustChangePassword;

  return (
    <div className="min-h-screen bg-[#0b3d4c] px-4 py-8">
      <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-5 text-[#163044] shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0e7490]">
          AquAid{user.branchName ? ` · ${user.branchName}` : ""}
        </p>
        <h1 className="text-2xl font-semibold">{forced ? "Set your new password" : "Change password"}</h1>
        <p className="text-sm text-slate-600">
          {forced
            ? "Your manager gave you a temporary password. Choose a new one before you continue."
            : "Enter your current password, then choose a new one."}
        </p>
        <label className="block text-sm font-medium">
          {forced ? "Temporary password" : "Current password"}
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium">
          New password
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium">
          Confirm new password
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </label>
        <p className="text-xs text-slate-500">Use at least 8 characters.</p>
        {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="tap w-full rounded-xl bg-[#0e7490] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save new password"}
        </button>
        {!forced ? (
          <button type="button" className="tap w-full text-sm font-semibold text-[#0e7490]" onClick={() => router.push("/home")}>
            Back to Home
          </button>
        ) : null}
      </form>
    </div>
  );
}
