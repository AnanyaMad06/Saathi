"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BellRing,
  LayoutDashboard,
  LogOut,
  Users,
  HeartHandshake,
} from "lucide-react";
import { useAuth } from "@/app/providers";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/alerts", label: "Alerts", icon: BellRing },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/patient", label: "Patient view", icon: HeartHandshake },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/dashboard" className="brand" style={{ color: "inherit" }}>
          <div className="brand-mark">स</div>
          <div>
            <div className="brand-name">Saathi</div>
            <div className="brand-sub">Caregiver Console</div>
          </div>
        </Link>
        <nav className="nav">
          {nav.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">
              {(user?.name || "C")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>
                {user?.name || "Caregiver"}
              </div>
              <div style={{ fontSize: 11, color: "#8ab4b2" }}>{user?.email}</div>
            </div>
            <button
              className="nav-item"
              onClick={signOut}
              title="Sign out"
              aria-label="Sign out"
              style={{ marginLeft: "auto", padding: 8 }}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
