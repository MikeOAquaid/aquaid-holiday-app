"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { isManagerRole, type SessionUser } from "@/lib/types";

const STAFF_LINKS = [
  { href: "/home", label: "Home" },
  { href: "/request", label: "Request" },
  { href: "/calendar", label: "Calendar" },
];

const MANAGER_LINKS = [
  { href: "/approvals", label: "Approvals" },
  { href: "/team", label: "Team" },
  { href: "/sickness", label: "Sickness" },
  { href: "/people", label: "Allowances" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/me")
      .then((data) => {
        setUser(data.user);
        if (data.user.mustChangePassword) {
          router.replace("/set-password");
          return;
        }
        const managerOnly = ["/approvals", "/team", "/sickness", "/people", "/branch"];
        if (!isManagerRole(data.user.role) && managerOnly.includes(pathname)) {
          router.replace("/home");
        }
      })
      .catch(() => router.replace("/login"))
      .finally(() => setReady(true));
  }, [pathname, router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  if (!ready) {
    return <div className="grid min-h-screen place-items-center text-slate-500">Loading AquAid…</div>;
  }
  if (!user) return null;

  const links = [
    ...STAFF_LINKS,
    ...(isManagerRole(user.role) ? MANAGER_LINKS : []),
    ...(user.role === "admin" ? [{ href: "/branch", label: "Branch" }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#f3f7f8] pb-24 md:pb-8">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-[#0b3a4a] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-cyan-100">AquAid · {user.branchName}</p>
            <h1 className="text-lg font-semibold">Holiday & Sickness</h1>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-cyan-100">
              {user.role} · {user.departmentName}
            </p>
            <div className="mt-1 flex justify-end gap-3 text-xs text-cyan-100">
              <a href="/set-password" className="underline">
                Change password
              </a>
              <button type="button" onClick={logout} className="underline">
                Sign out
              </button>
            </div>
          </div>
        </div>
        <nav className="mx-auto hidden max-w-6xl gap-1 px-4 pb-3 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-full px-3 py-2 text-sm ${
                pathname === link.href ? "bg-white text-[#0b3a4a]" : "text-cyan-50 hover:bg-white/10"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-6xl justify-between gap-1 overflow-x-auto">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`tap flex min-w-[4.4rem] flex-1 items-center justify-center rounded-xl px-2 text-center text-xs font-semibold ${
                pathname === link.href ? "bg-[#0b3a4a] text-white" : "text-slate-600"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
