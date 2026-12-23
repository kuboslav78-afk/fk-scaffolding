"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/logo";

type NavItem = {
  href: string;
  label: string;
  adminOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Nástenka" },
  { href: "/hodiny", label: "Hodiny" },
  { href: "/doklady", label: "Doklady" },
  { href: "/admin", label: "Administrácia", adminOnly: true },
  { href: "/admin/employees", label: "Zamestnanci", adminOnly: true },
  { href: "/admin/sites", label: "Stavby", adminOnly: true },
  { href: "/admin/orders", label: "Objednávky", adminOnly: true },
  { href: "/admin/payroll", label: "Výplaty", adminOnly: true },
  { href: "/admin/diary", label: "Stavebný denník", adminOnly: true },
  { href: "/admin/fuel-cards", label: "Palivové karty", adminOnly: true },
];

function NavLinks({ role, onNavigate }: { role: string; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col">
      {NAV_ITEMS.filter((item) => !item.adminOnly || role === "admin").map((item, i) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 items-center justify-between border-b border-ink-200 px-5 text-sm font-bold uppercase transition-colors ${
              active ? "bg-brand-500 text-[#0d0d0c]" : "text-ink-900 hover:bg-ink-100"
            }`}
          >
            {item.label}
            <span className="font-mono text-[11px] font-normal">{String(i + 1).padStart(2, "0")}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({
  fullName,
  role,
  children,
}: {
  fullName: string;
  role: string;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="relative flex min-h-screen overflow-hidden bg-background print:block print:overflow-visible">
      {/* Desktop sidebar */}
      <aside className="no-print relative z-10 hidden w-60 shrink-0 flex-col border-r-2 border-ink-950 bg-surface md:flex">
        <div className="border-b-2 border-ink-950 px-5 py-5">
          <Logo />
        </div>
        <div className="flex-1">
          <NavLinks role={role} />
        </div>
        <div className="space-y-2 border-t border-ink-100 p-3">
          <ThemeToggle />
          <div className="truncate px-2 text-xs text-ink-500">{fullName}</div>
          <form action={signOut}>
            <button className="btn-ghost w-full justify-start px-2">Odhlásiť sa</button>
          </form>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Mobile topbar */}
        <div className="no-print flex items-center justify-between border-b-2 border-ink-950 bg-surface px-4 py-3 md:hidden">
          <Logo size={36} />
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Otvoriť menu"
            className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100"
          >
            <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
              <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-64 flex-col overflow-y-auto border-r-2 border-ink-950 bg-surface p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-semibold text-ink-900">FK Scaffolding</span>
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Zavrieť menu"
                className="rounded-md p-1 text-ink-500 hover:bg-ink-100"
              >
                <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
                  <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <NavLinks role={role} onNavigate={() => setMobileOpen(false)} />
            <div className="mt-auto space-y-2 border-t border-ink-100 pt-3">
              <ThemeToggle />
              <div className="truncate px-2 text-xs text-ink-500">{fullName}</div>
              <form action={signOut}>
                <button className="btn-ghost w-full justify-start px-2">Odhlásiť sa</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
