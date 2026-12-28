export function sicknessCalloutNote(managerName?: string | null): string {
  const manager = managerName?.trim() || "your branch manager";
  return `Off sick? Sickness can't be logged in this app — please call ${manager} before your shift starts (and call daily by 1:00 PM while off).`;
}

export function SicknessCallout({
  compact = false,
  managerName,
}: {
  compact?: boolean;
  managerName?: string | null;
}) {
  return (
    <aside className="rounded-2xl bg-[#e6f4f7] px-4 py-3 text-sm text-[#0b3a4a] ring-1 ring-cyan-100">
      <p className={compact ? "" : "font-medium"}>{sicknessCalloutNote(managerName)}</p>
    </aside>
  );
}
