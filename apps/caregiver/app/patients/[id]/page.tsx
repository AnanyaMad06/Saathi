"use client";

import { useParams } from "next/navigation";
import {
  Activity,
  BellRing,
  CalendarClock,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Guard } from "@/components/Guard";
import { Shell } from "@/components/Shell";
import { LocationMap } from "@/components/LocationMap";
import {
  Badge,
  EmptyState,
  ErrorState,
  Loading,
  formatDate,
  timeAgo,
} from "@/components/UI";
import {
  useCheckIns,
  useEscalations,
  useLocation,
  usePatient,
  useSchedules,
} from "@/lib/hooks";

function PatientDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const patientQ = usePatient(id);
  const schedulesQ = useSchedules(id);
  const checkInsQ = useCheckIns(id);
  const locationQ = useLocation(id);
  const escalationsQ = useEscalations();

  const patient = patientQ.data;
  const schedule = schedulesQ.data?.find((s) => s.enabled) || schedulesQ.data?.[0];
  const checkIns = checkInsQ.data || [];
  const escalations = (escalationsQ.data || []).filter((e) => e.patientId === id);

  if (patientQ.isLoading) {
    return (
      <Shell>
        <Loading label="Loading patient…" />
      </Shell>
    );
  }
  if (patientQ.error || !patient) {
    return (
      <Shell>
        <ErrorState
          message={(patientQ.error as Error)?.message || "Patient not found"}
        />
      </Shell>
    );
  }

  const profile = patient.patientProfile;

  return (
    <Shell>
      <div className="topbar">
        <div>
          <div className="row" style={{ border: 0, padding: 0 }}>
            <div className="row-main">
              <div className="avatar" style={{ width: 46, height: 46, fontSize: 16 }}>
                {patient.name
                  .split(" ")
                  .map((n: string) => n[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <div>
                <h1 className="page-title" style={{ margin: 0 }}>
                  {patient.name}
                </h1>
                <p className="page-sub" style={{ margin: 0 }}>
                  {patient.email}
                </p>
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Badge value={profile?.consentStatus || "PENDING"} kind="status" />
          <Badge
            value={profile?.monitoringEnabled ? "Monitoring on" : "Paused"}
            kind="status"
          />
          <Badge value={profile?.preferredLanguage || "en"} kind="info" />
        </div>
      </div>

      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <UserRound size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
              Profile
            </h2>
          </div>
          <div className="row">
            <span className="row-meta">Age band</span>
            <span style={{ fontWeight: 600 }}>{profile?.ageBand || "—"}</span>
          </div>
          <div className="row">
            <span className="row-meta">Consent</span>
            <Badge value={profile?.consentStatus || "PENDING"} kind="status" />
          </div>
          <div className="row">
            <span className="row-meta">Time zone</span>
            <span style={{ fontWeight: 600 }}>{profile?.timeZone || "—"}</span>
          </div>
          <div className="row">
            <span className="row-meta">Caregivers</span>
            <span style={{ fontWeight: 600 }}>
              {patient.relationshipsAsPatient?.length || 0}
            </span>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <CalendarClock size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
              Schedule
            </h2>
          </div>
          {schedulesQ.isLoading ? (
            <Loading />
          ) : !schedule ? (
            <EmptyState title="No schedule configured" />
          ) : (
            <>
              <div className="row">
                <span className="row-meta">Interval</span>
                <span style={{ fontWeight: 600 }}>{schedule.frequencyMinutes} min</span>
              </div>
              <div className="row">
                <span className="row-meta">Preferred time</span>
                <span style={{ fontWeight: 600 }}>{schedule.preferredLocalTime || "—"}</span>
              </div>
              <div className="row">
                <span className="row-meta">Next check-in</span>
                <span style={{ fontWeight: 600 }}>{formatDate(schedule.nextScheduledAt)}</span>
              </div>
              <div className="row">
                <span className="row-meta">Status</span>
                <Badge value={schedule.enabled ? "Enabled" : "Paused"} kind="status" />
              </div>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <ShieldCheck size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
              Relationships
            </h2>
          </div>
          {(patient.relationshipsAsPatient || []).length === 0 ? (
            <EmptyState title="No linked caregivers" />
          ) : (
            <div className="list">
              {patient.relationshipsAsPatient.map((r: any) => (
                <div className="row" key={r.id}>
                  <div>
                    <div className="row-title">{r.caregiver.name}</div>
                    <div className="row-meta">{r.relationship}</div>
                  </div>
                  <Badge value={r.permissionStatus} kind="status" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-head">
          <h2 className="card-title" style={{ margin: 0 }}>
            <MapPin size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
            Authorized location
          </h2>
          <span className="timestamp">Historical snapshot</span>
        </div>
        {locationQ.isLoading ? (
          <Loading />
        ) : (
          <LocationMap location={locationQ.data} />
        )}
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <Activity size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
              Check-in history
            </h2>
          </div>
          {checkInsQ.isLoading ? (
            <Loading />
          ) : checkIns.length === 0 ? (
            <EmptyState title="No check-ins recorded" />
          ) : (
            <div className="list">
              {checkIns.slice(0, 10).map((c) => (
                <div className="row" key={c.id}>
                  <div>
                    <div className="row-title">{c.outcome || c.status}</div>
                    <div className="row-meta">
                      {c.language.toUpperCase()} · {formatDate(c.scheduledAt)}
                    </div>
                  </div>
                  <Badge value={c.status} kind="status" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <BellRing size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
              Escalation history
            </h2>
          </div>
          {escalationsQ.isLoading ? (
            <Loading />
          ) : escalations.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No escalations" />
          ) : (
            <div className="list">
              {escalations.slice(0, 10).map((e) => (
                <div className="row" key={e.id}>
                  <div>
                    <div className="row-title">{String(e.triggerCategory).replace(/_/g, " ")}</div>
                    <div className="row-meta">{timeAgo(e.createdAt)}</div>
                  </div>
                  <div className="row-end">
                    <Badge value={e.severity} kind="severity" />
                    <Badge value={e.status} kind="status" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

export default function PatientDetailPage() {
  return (
    <Guard>
      <PatientDetail />
    </Guard>
  );
}
