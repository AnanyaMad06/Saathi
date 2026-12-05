"use client";

import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="state">
      <div className="spinner" />
      <p style={{ marginTop: 12 }}>{label}</p>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="state">
      <div className="state-icon">
        <Icon size={22} />
      </div>
      <p style={{ fontWeight: 700, color: "var(--text)", margin: "0 0 4px" }}>
        {title}
      </p>
      {description && <p style={{ margin: 0, fontSize: 13 }}>{description}</p>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state">
      <div className="state-icon" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}>
        <AlertCircle size={22} />
      </div>
      <p style={{ fontWeight: 700, color: "var(--text)", margin: "0 0 6px" }}>
        Something went wrong
      </p>
      <p style={{ margin: "0 0 12px", fontSize: 13 }}>{message}</p>
      {onRetry && (
        <button className="btn btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Badge({
  value,
  kind = "neutral",
}: {
  value: string;
  kind?: "neutral" | "severity" | "status" | "ok" | "info";
}) {
  const v = String(value || "").toLowerCase();
  let cls = "badge badge-neutral";
  if (kind === "severity") {
    cls = `badge badge-${["low", "medium", "high", "critical"].includes(v) ? v : "neutral"}`;
  } else if (kind === "status") {
    const map: Record<string, string> = {
      acknowledged: "info",
      resolved: "ok",
      accepted: "ok",
      granted: "ok",
      verified: "ok",
      active: "ok",
      created: "warn",
      notified: "warn",
      escalated: "critical",
      missed: "danger",
      revoked: "danger",
      pending: "warn",
      completed: "ok",
    };
    cls = `badge badge-${map[v] || "neutral"}`;
  } else if (kind === "ok") {
    cls = "badge badge-ok";
  } else if (kind === "info") {
    cls = "badge badge-info";
  }
  return <span className={cls}>{value}</span>;
}

export function StatCard({
  icon: Icon,
  label,
  value,
  tone = "primary",
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  tone?: "primary" | "danger" | "warn" | "ok" | "info";
}) {
  const styles: Record<string, { bg: string; color: string }> = {
    primary: { bg: "var(--primary-soft)", color: "var(--primary)" },
    danger: { bg: "var(--danger-soft)", color: "var(--danger)" },
    warn: { bg: "var(--warn-soft)", color: "var(--warn)" },
    ok: { bg: "var(--ok-soft)", color: "var(--ok)" },
    info: { bg: "var(--info-soft)", color: "var(--info)" },
  };
  const s = styles[tone];
  return (
    <div className="card stat">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className="stat-icon" style={{ background: s.bg, color: s.color }}>
          <Icon size={19} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "—";
  }
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return "—";
  }
}

export function SuccessNote({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        alignItems: "center",
        background: "var(--ok-soft)",
        color: "var(--ok)",
        padding: "10px 12px",
        borderRadius: 10,
        fontSize: 13,
        marginBottom: 14,
      }}
    >
      <CheckCircle2 size={17} /> {children}
    </div>
  );
}
