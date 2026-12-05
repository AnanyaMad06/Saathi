"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  MapPin,
} from "lucide-react";
import { Guard } from "@/components/Guard";
import { Shell } from "@/components/Shell";
import { LocationMap } from "@/components/LocationMap";
import {
  Badge,
  ErrorState,
  Loading,
  SuccessNote,
  formatDate,
  timeAgo,
} from "@/components/UI";
import { useAuth } from "@/app/providers";
import { acknowledgeEscalation, resolveEscalation } from "@/lib/api";
import { useEscalations, useLocation } from "@/lib/hooks";
import type { Escalation } from "@/lib/types";

function parseEvidence(e: Escalation): Record<string, unknown> {
  try {
    return typeof e.triggerEvidence === "string"
      ? JSON.parse(e.triggerEvidence)
      : e.triggerEvidence || {};
  } catch {
    return {};
  }
}

function AlertRow({ escalation }: { escalation: Escalation }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState("");
  const [done, setDone] = useState("");

  const locationQ = useLocation(expanded ? escalation.patientId : undefined);

  const ack = useMutation({
    mutationFn: () =>
      acknowledgeEscalation(
        escalation.id,
        user!.id,
        note || undefined
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["escalations"] });
      setDone("Alert acknowledged and logged.");
    },
  });

  const resolve = useMutation({
    mutationFn: () =>
      resolveEscalation(
        escalation.id,
        user!.id,
        note || "Reviewed and followed up with the patient."
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["escalations"] });
      setDone("Alert resolved with follow-up recorded.");
    },
  });

  const active = !["RESOLVED", "ACKNOWLEDGED"].includes(escalation.status);
  const evidence = parseEvidence(escalation);
  const transcript = evidence?.transcript || evidence?.signal;

  return (
    <div className={`card alert ${escalation.severity.toLowerCase()}`} style={{ marginBottom: 14 }}>
      <div className="card-head">
        <div className="row-main">
          <div
            className="stat-icon"
            style={{
              background:
                escalation.severity === "CRITICAL" || escalation.severity === "HIGH"
                  ? "var(--danger-soft)"
                  : "var(--warn-soft)",
              color:
                escalation.severity === "CRITICAL" || escalation.severity === "HIGH"
                  ? "var(--danger)"
                  : "var(--warn)",
            }}
          >
            <BellRing size={18} />
          </div>
          <div>
            <div className="row-title">
              {String(escalation.triggerCategory).replace(/_/g, " ")}
            </div>
            <div className="row-meta">
              {escalation.patient?.name || "Patient"} · {timeAgo(escalation.createdAt)} ·{" "}
              {formatDate(escalation.createdAt)}
            </div>
          </div>
        </div>
        <div className="row-end">
          <Badge value={escalation.severity} kind="severity" />
          <Badge value={escalation.status} kind="status" />
        </div>
      </div>

      <p className="alert-body">
        <b>Why:</b>{" "}
        {transcript
          ? `Patient said: “${String(transcript).slice(0, 220)}”`
          : `Operational signal: ${String(escalation.triggerCategory).replace(/_/g, " ")}.`}
      </p>
      {escalation.resolutionDetails && (
        <p className="alert-body">
          <b>Follow-up:</b> {escalation.resolutionDetails}
        </p>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button
          className="btn btn-sm"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <MapPin size={14} /> {expanded ? "Hide location" : "View last location"}
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {active && (
          <>
            <button
              className="btn btn-primary btn-sm"
              disabled={ack.isPending}
              onClick={() => ack.mutate()}
            >
              <CheckCircle2 size={14} /> {ack.isPending ? "Working…" : "Acknowledge"}
            </button>
            <button
              className="btn btn-sm"
              disabled={resolve.isPending}
              onClick={() => resolve.mutate()}
            >
              Resolve
            </button>
          </>
        )}
      </div>

      {active && (
        <div className="field" style={{ marginTop: 14, maxWidth: 560 }}>
          <label htmlFor={`note-${escalation.id}`}>Follow-up notes (optional)</label>
          <textarea
            id={`note-${escalation.id}`}
            className="textarea"
            rows={2}
            placeholder="e.g. Spoke with patient; resting comfortably."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      )}

      {(ack.isError || resolve.isError) && (
        <div className="error-box" style={{ marginTop: 10 }}>
          {(ack.error || resolve.error) instanceof Error
            ? (ack.error || resolve.error)!.message
            : "Action failed"}
        </div>
      )}
      {done && (
        <div style={{ marginTop: 10 }}>
          <SuccessNote>{done}</SuccessNote>
        </div>
      )}

      {expanded && (
        <div style={{ marginTop: 14, maxWidth: 640 }}>
          {locationQ.isLoading ? (
            <Loading />
          ) : (
            <LocationMap location={locationQ.data} />
          )}
        </div>
      )}
    </div>
  );
}

function AlertsContent() {
  const q = useEscalations();
  const alerts = q.data || [];
  const [filter, setFilter] = useState<"open" | "all">("open");
  const shown =
    filter === "open"
      ? alerts.filter((a) => !["RESOLVED", "ACKNOWLEDGED"].includes(a.status))
      : alerts;

  return (
    <Shell>
      <div className="topbar">
        <div>
          <h1 className="page-title">Alerts</h1>
          <p className="page-sub">
            Escalations are operational signals reviewed by a human caregiver.
            They are not medical diagnoses or emergency dispatch.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className={`chip ${filter === "open" ? "active" : ""}`}
            onClick={() => setFilter("open")}
          >
            Open
          </button>
          <button
            className={`chip ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            All
          </button>
        </div>
      </div>

      {q.isLoading ? (
        <Loading label="Loading alerts…" />
      ) : q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : shown.length === 0 ? (
        <div className="card">
          <div className="state">
            <div className="state-icon" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}>
              <CheckCircle2 size={22} />
            </div>
            <p style={{ fontWeight: 700, color: "var(--text)", margin: "0 0 4px" }}>
              {filter === "open" ? "No open alerts" : "No alerts yet"}
            </p>
            <p style={{ margin: 0, fontSize: 13 }}>
              Run a demo scenario from the home page to see an alert here.
            </p>
          </div>
        </div>
      ) : (
        <div>
          {shown.map((a) => (
            <AlertRow key={a.id} escalation={a} />
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: 18, display: "flex", gap: 10 }}>
        <Clock3 size={18} color="var(--primary)" />
        <div className="row-meta">
          Locations are historical snapshots with their capture time shown. A caregiver alert never
          means emergency services were contacted.
        </div>
      </div>
    </Shell>
  );
}

export default function AlertsPage() {
  return (
    <Guard>
      <AlertsContent />
    </Guard>
  );
}
