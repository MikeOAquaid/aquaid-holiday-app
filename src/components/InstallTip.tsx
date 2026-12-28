"use client";

import { useEffect, useState } from "react";

const DISMISS_KEY = "aquaid-install-tip-dismissed";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function InstallTip({
  dismissible = false,
  defaultOpen = false,
}: {
  dismissible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      setHidden(true);
      return;
    }
    if (dismissible && window.localStorage.getItem(DISMISS_KEY) === "1") {
      setHidden(true);
    }
  }, [dismissible]);

  if (hidden) return null;

  return (
    <aside className="rounded-2xl bg-white px-4 py-3 text-sm text-[#163044] ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          className="text-left font-semibold text-[#0b3d4c]"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          Install on your phone
        </button>
        {dismissible ? (
          <button
            type="button"
            className="text-xs font-semibold text-slate-500"
            onClick={() => {
              window.localStorage.setItem(DISMISS_KEY, "1");
              setHidden(true);
            }}
          >
            Dismiss
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="mt-2 space-y-1 text-slate-600">
          <p>iPhone (Safari): Tap Share → Add to Home Screen</p>
          <p>Android (Chrome): Tap menu (⋮) → Add to Home screen / Install app</p>
        </div>
      ) : null}
    </aside>
  );
}
