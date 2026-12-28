"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { countWorkingDays, type DayPortion } from "@/lib/calendar";

export default function RequestPage() {
  const router = useRouter();
  const [startDate, setStartDate] = useState("2027-01-21");
  const [endDate, setEndDate] = useState("2027-01-21");
  const [portion, setPortion] = useState<DayPortion>("full");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const workingDays = useMemo(() => {
    try {
      if (!startDate || !endDate || endDate < startDate) return 0;
      return countWorkingDays(startDate, endDate, startDate === endDate ? portion : "full");
    } catch {
      return 0;
    }
  }, [startDate, endDate, portion]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/holidays", {
        method: "POST",
        body: JSON.stringify({
          startDate,
          endDate,
          portion: startDate === endDate ? portion : "full",
          note,
        }),
      });
      router.push("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h2 className="text-2xl font-semibold">Request holiday</h2>
        <p className="text-sm text-slate-600">
          Working days are Monday to Friday, excluding England & Wales bank holidays. Half days count as 0.5.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <label className="block text-sm font-medium">
          Start date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (endDate < e.target.value) setEndDate(e.target.value);
            }}
            required
          />
        </label>
        <label className="block text-sm font-medium">
          End date
          <input
            className="tap mt-1 w-full rounded-xl border border-slate-300 px-3"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </label>
        <fieldset>
          <legend className="text-sm font-medium">Day type</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["full", "am", "pm"] as DayPortion[]).map((value) => (
              <button
                key={value}
                type="button"
                disabled={startDate !== endDate && value !== "full"}
                onClick={() => setPortion(value)}
                className={`tap rounded-xl text-sm font-semibold ring-1 ${
                  portion === value ? "bg-[#0b3a4a] text-white ring-[#0b3a4a]" : "bg-white ring-slate-200"
                } disabled:opacity-40`}
              >
                {value === "full" ? "Full day" : value.toUpperCase()}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-medium">
          Note (optional)
          <textarea
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <p className="rounded-xl bg-[#e6f4f7] px-3 py-2 text-sm">
          This request uses <strong>{workingDays}</strong> working day{workingDays === 1 ? "" : "s"}.
        </p>
        {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="tap w-full rounded-xl bg-[#0e7490] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Sending…" : "Submit request"}
        </button>
      </form>
    </div>
  );
}
