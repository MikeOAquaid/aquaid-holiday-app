"use client";

export function YearSwitch({
  year,
  onChange,
}: {
  year: number;
  onChange: (year: number) => void;
}) {
  return (
    <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-slate-200">
      {[2026, 2027].map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          className={`tap rounded-full px-4 text-sm font-semibold ${
            year === value ? "bg-[#0b3a4a] text-white" : "text-slate-600"
          }`}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
