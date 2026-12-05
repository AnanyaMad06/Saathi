"use client";

import Link from "next/link";
import {
  Activity,
  BellRing,
  CheckCircle2,
  Clock3,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useMemo } from "react";
import { Guard } from "@/components/Guard";
import { Shell } from "@/components/Shell";
import {
  Badge,
  EmptyState,
  ErrorState,
  Loading,
  StatCard,
  timeAgo,
} from "@/components/UI";
import { useAuth } from "@/app/providers";
import { useCheckIns, useEscalations, usePatients } from "@/lib/hooks";

function DashboardContent() {
  const { user } = useAuth();
  const patientsQ = usePatients();
  const escalationsQ = useEscalations();

  const patients = patientsQ.data || [];
  const escalations = escalationsQ.data || [];
  const openAlerts = escalations.filter((e) => !["RESOLVED", "ACKNOWLEDGED"].includes(e.status));
  const resolved = escalations.filter((e) => e.status === "RESOLVED");
  const monitoring = patients.filter(
    (p) => p.patient.patientProfile?.monitoringEnabled
  ).length;

  const firstPatientId = patients[0]?.patient.id;
  const checkInsQ = useCheckIns(firstPatientId);
  const checkIns = checkInsQ.data || [];

  const today = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return checkIns.filter((c) => new Date(c.scheduledAt) >= start).length;
  }, [checkIns]);

  const error = patientsQ.error || escalationsQ.error;

  return (
    <Shell>
      <div className="topbar">
        <div>
          <h1 className="page-title">Good day, {user?.name?.split(" ")[0]}</h1>
          <p className="page-sub">
            Here is what needs your attention across your patients.
          </p>
        </div>
        <span className="demo-badge">Live Demo</span>
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorState
            message={(error as Error).message}
            onRetry={() => {
              patientsQ.refetch();
              escalationsQ.refetch();
            }}
          />
        </div>
      )}

      {(patientsQ.isLoading || escalationsQ.isLoading) ? (
        <Loading label="Loading your overview…" />
      ) : (
        <>
          <div className="grid grid-4" style={{ marginBottom: 20 }}>
            <StatCard icon={Users} label="Assigned patients" value={patients.length} />
            <StatCard icon={BellRing} label="Open alerts" value={openAlerts.length} tone="danger" />
            <StatCard icon={ShieldCheck} label="Monitoring on" value={monitoring} tone="ok" />
            <StatCard icon={CheckCircle2} label="Check-ins today" value={today} tone="info" />
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-head">
                <h2 className="card-title" style={{ margin: 0 }}>
                  Patients
                </h2>
                <Link href="/patients" className="timestamp">
                  View all →
                </Link>
              </div>
              {patients.length === 0 ? (
                <EmptyState title="No patients assigned" description="A patient must grant you access." />
              ) : (
                <div className="list">
                  {patients.map((p) => (
                    <Link
                      href={`/patients/${p.patient.id}`}
                      key={p.relationshipId}
                      className="row"
                      style={{ color: "inherit" }}
                    >
                      <div className="row-main">
                        <div className="avatar">
                          {p.patient.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .slice(0, 2)}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="row-title">{p.patient.name}</div>
                          <div className="row-meta">
                            {p.patient.patientProfile?.preferredLanguage || "en"} ·{" "}
                            {p.relationship}
                          </div>
                        </div>
                      </div>
                      <div className="row-end">
                        <Badge
                          value={p.patient.patientProfile?.monitoringEnabled ? "Active" : "Paused"}
                          kind="status"
                        />
                        <Badge value={p.patient.patientProfile?.consentStatus || "PENDING"} kind="status" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title" style={{ margin: 0 }}>
                  Needs attention
                </h2>
                <Link href="/alerts" className="timestamp">
                  All alerts →
                </Link>
              </div>
              {openAlerts.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="All clear"
                  description="No unacknowledged escalations right now."
                />
              ) : (
                <div className="list">
                  {openAlerts.slice(0, 5).map((e) => (
                    <Link
                      href={`/alerts`}
                      key={e.id}
                      className="row"
                      style={{ color: "inherit" }}
                    >
                      <div className="row-main">
                        <div
                          className="stat-icon"
                          style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
                        >
                          <BellRing size={18} />
                        </div>
                        <div>
                          <div className="row-title">
                            {String(e.triggerCategory).replace(/_/g, " ")}
                          </div>
                          <div className="row-meta">
                            {e.patient?.name} · {timeAgo(e.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div className="row-end">
                        <Badge value={e.severity} kind="severity" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginTop: 20 }}>
            <div className="card-head">
              <h2 className="card-title" style={{ margin: 0 }}>
                Recent check-ins
              </h2>
              <span className="timestamp">Last {checkIns.length} sessions</span>
            </div>
            {checkInsQ.isLoading ? (
              <Loading />
            ) : checkIns.length === 0 ? (
              <EmptyState icon={Clock3} title="No check-ins yet" />
            ) : (
              <div className="list">
                {checkIns.slice(0, 6).map((c) => (
                  <div className="row" key={c.id}>
                    <div className="row-main">
                      <div className="stat-icon" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>
                        <Activity size={18} />
                      </div>
                      <div>
                        <div className="row-title">
                          {c.outcome || c.status}
                        </div>
                        <div className="row-meta">
                          {c.language.toUpperCase()} · {timeAgo(c.scheduledAt)}
                        </div>
                      </div>
                    </div>
                    <div className="row-end">
                      <Badge value={c.status} kind="status" />
                      {c.escalation && <Badge value={c.escalation.status} kind="status" />}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card" style={{ marginTop: 20, display: "flex", gap: 14, alignItems: "center" }}>
            <MapPin size={20} color="var(--primary)" />
            <div>
              <div style={{ fontWeight: 700 }}>Location sharing is consent-based</div>
              <div className="row-meta">
                Coordinates are shown only for authorised caregivers and always display their capture time.
              </div>
            </div>
            <span className="badge badge-neutral" style={{ marginLeft: "auto" }}>
              {resolved.length} resolved
            </span>
          </div>
        </>
      )}
    </Shell>
  );
}

export default function DashboardPage() {
  return (
    <Guard>
      <DashboardContent />
    </Guard>
  );
}
