"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, History, Send } from "lucide-react";
import { Guard } from "@/components/Guard";
import { Shell } from "@/components/Shell";
import {
  Badge,
  ErrorState,
  Loading,
  SuccessNote,
  formatDate,
} from "@/components/UI";
import { testNotification } from "@/lib/api";
import { useEscalations } from "@/lib/hooks";

function ActivityContent() {
  const q = useEscalations();
  const qc = useQueryClient();
  const [sent, setSent] = useState(false);
  const alerts = q.data || [];

  const notify = useMutation({
    mutationFn: () => testNotification(),
    onSuccess: () => {
      setSent(true);
      qc.invalidateQueries({ queryKey: ["escalations"] });
    },
  });

  return (
    <Shell>
      <div className="topbar">
        <div>
          <h1 className="page-title">Activity</h1>
          <p className="page-sub">A timeline of escalation events and system checks.</p>
        </div>
        <span className="demo-badge">Live Demo</span>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <History size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
              Escalation timeline
            </h2>
          </div>
          {q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
          ) : alerts.length === 0 ? (
            <div className="state">
              <p style={{ margin: 0 }}>No events recorded yet.</p>
            </div>
          ) : (
            <div className="list">
              {alerts.map((a) => (
                <div className="row" key={a.id}>
                  <div>
                    <div className="row-title">
                      {String(a.triggerCategory).replace(/_/g, " ")}
                    </div>
                    <div className="row-meta">
                      {a.patient?.name} · {formatDate(a.createdAt)}
                    </div>
                  </div>
                  <div className="row-end">
                    <Badge value={a.severity} kind="severity" />
                    <Badge value={a.status} kind="status" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-head">
              <h2 className="card-title" style={{ margin: 0 }}>
                <Bell size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
                Notification check
              </h2>
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
              Send a test notification to verify the demo notification provider. No real
              email or SMS is sent in demo mode.
            </p>
            <button
              className="btn btn-primary"
              style={{ marginTop: 10 }}
              disabled={notify.isPending}
              onClick={() => notify.mutate()}
            >
              <Send size={15} /> {notify.isPending ? "Sending…" : "Send test notification"}
            </button>
            {notify.isError && (
              <div className="error-box" style={{ marginTop: 12 }}>
                {(notify.error as Error).message}
              </div>
            )}
            {sent && (
              <div style={{ marginTop: 12 }}>
                <SuccessNote>Test notification recorded by the demo provider.</SuccessNote>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h2 className="card-title" style={{ margin: 0 }}>About this demo</h2>
            </div>
            <ul style={{ color: "var(--text-muted)", fontSize: 13, paddingLeft: 18, margin: 0 }}>
              <li>Patient data is entirely fictional.</li>
              <li>Voice uses a scripted demo adapter, not live AI.</li>
              <li>Emergency dispatch is a sandbox; no services are contacted.</li>
              <li>Safety signals are deterministic and reviewed by a caregiver.</li>
            </ul>
          </div>
        </div>
      </div>
    </Shell>
  );
}

export default function ActivityPage() {
  return (
    <Guard>
      <ActivityContent />
    </Guard>
  );
}
