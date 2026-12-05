"use client";

import Link from "next/link";
import { ShieldCheck, Users } from "lucide-react";
import { Guard } from "@/components/Guard";
import { Shell } from "@/components/Shell";
import { Badge, EmptyState, ErrorState, Loading } from "@/components/UI";
import { usePatients } from "@/lib/hooks";

function PatientsContent() {
  const q = usePatients();
  const patients = q.data || [];

  return (
    <Shell>
      <div className="topbar">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="page-sub">
            People who have granted you monitoring access.
          </p>
        </div>
        <span className="demo-badge">Live Demo</span>
      </div>

      {q.isLoading ? (
        <Loading label="Loading patients…" />
      ) : q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : patients.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title="No patients assigned"
            description="A patient must link and verify you before their data appears here."
          />
        </div>
      ) : (
        <div className="grid grid-3">
          {patients.map((p) => (
            <Link
              href={`/patients/${p.patient.id}`}
              key={p.relationshipId}
              className="card"
              style={{ color: "inherit", transition: "transform .1s, box-shadow .1s" }}
            >
              <div className="card-head">
                <div className="row-main" style={{ gap: 10 }}>
                  <div className="avatar">
                    {p.patient.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)}
                  </div>
                  <div>
                    <div className="row-title" style={{ fontSize: 16 }}>
                      {p.patient.name}
                    </div>
                    <div className="row-meta">{p.relationship}</div>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                <Badge value={p.patient.patientProfile?.preferredLanguage || "en"} kind="info" />
                <Badge
                  value={p.patient.patientProfile?.monitoringEnabled ? "Monitoring on" : "Paused"}
                  kind="status"
                />
                <Badge value={p.patient.patientProfile?.consentStatus || "PENDING"} kind="status" />
              </div>
              <div className="row-meta">
                <ShieldCheck size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                Verification: {p.verificationStatus}
              </div>
              <div className="row-meta" style={{ marginTop: 4 }}>
                {p.patient.patientProfile?.checkInIntervalMinutes || 60} min check-in interval
              </div>
            </Link>
          ))}
        </div>
      )}
    </Shell>
  );
}

export default function PatientsPage() {
  return (
    <Guard>
      <PatientsContent />
    </Guard>
  );
}
