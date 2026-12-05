"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  HeartHandshake,
  MapPin,
  Mic,
  Siren,
} from "lucide-react";
import { runDemoScenario, demoPatientLogin, patientCall } from "@/lib/api";

type Session = { token: string; patientId: string; name: string };

export default function PatientDemoPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [transcript, setTranscript] = useState("");
  const [checkInId, setCheckInId] = useState("");
  const [history, setHistory] = useState<{ label: string; time: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await demoPatientLogin();
        setSession({
          token: res.tokens.accessToken,
          patientId: res.user.id,
          name: res.user.name,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not open patient demo");
      }
    })();
  }, []);

  function log(label: string) {
    setHistory((h) => [{ label, time: new Date().toLocaleTimeString() }, ...h].slice(0, 8));
  }

  async function sos() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const res = await runDemoScenario("patient_requests_help", session.patientId, session.token);
      setMessage(res.message || "Help request recorded.");
      log("SOS: caregiver alert created");
    } catch (err) {
      setError(err instanceof Error ? err.message : "SOS failed");
    } finally {
      setBusy(false);
    }
  }

  async function startCheckIn() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const res = await patientCall.createCheckIn(session.token, session.patientId);
      setCheckInId(res.session.id);
      setMessage("Check-in started. Type how you feel, then send your response.");
      log("Check-in started");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start check-in");
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!session || !checkInId || !transcript.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await patientCall.respond(session.token, checkInId, transcript.trim());
      setMessage(`Saathi: ${res.aiResponse}`);
      log(res.decision.action === "ESCALATE" ? "Concern reported → escalation" : "Response sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send response");
    } finally {
      setBusy(false);
    }
  }

  async function shareLocation() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      await patientCall.shareLocation(session.token, session.patientId);
      setMessage("Demo location shared. Caregivers see it with its capture time.");
      log("Demo location shared");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share location");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 28 }}>
      <div className="topbar">
        <div>
          <h1 className="page-title">Patient view</h1>
          <p className="page-sub">
            {session ? `Signed in as ${session.name}` : "Opening your session…"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <span className="demo-badge">Live Demo</span>
          <Link href="/dashboard" className="btn btn-sm">
            <ArrowLeft size={14} /> Caregiver view
          </Link>
        </div>
      </div>

      {error && <div className="error-box" style={{ marginBottom: 16 }}>{error}</div>}
      {message && (
        <div
          style={{
            background: "var(--primary-soft)",
            borderRadius: 12,
            padding: 14,
            marginBottom: 16,
            lineHeight: 1.6,
          }}
        >
          {message}
        </div>
      )}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <HeartHandshake size={17} style={{ verticalAlign: -3, marginRight: 6 }} />
              Daily check-in
            </h2>
          </div>
          <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
            A calm conversation in your language. No diagnosis — a caregiver reviews any concern.
          </p>
          <button className="btn btn-primary" style={{ width: "100%", marginTop: 12 }} disabled={busy || !session} onClick={startCheckIn}>
            <Mic size={16} /> Start wellness check-in
          </button>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="transcript">Your response</label>
            <textarea
              id="transcript"
              className="textarea"
              rows={3}
              placeholder="Type how you feel, for example: I need help"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
          </div>
          <button className="btn" style={{ width: "100%" }} disabled={busy || !checkInId} onClick={send}>
            Send response
          </button>
        </div>

        <div>
          <div className="card" style={{ borderLeft: "4px solid var(--danger)" }}>
            <h2 className="card-title">
              <Siren size={17} style={{ verticalAlign: -3, marginRight: 6 }} />
              I need help
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
              Creates a real caregiver alert. This does not call emergency services — call your local
              emergency number for a real emergency.
            </p>
            <button className="btn btn-danger" style={{ width: "100%", marginTop: 10 }} disabled={busy || !session} onClick={sos}>
              Send help request
            </button>
          </div>

          <div className="card">
            <h2 className="card-title">
              <MapPin size={17} style={{ verticalAlign: -3, marginRight: 6 }} />
              Location
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
              Share a clearly labelled demo location. Caregivers see the capture time, never a live position.
            </p>
            <button className="btn" style={{ width: "100%", marginTop: 10 }} disabled={busy || !session} onClick={shareLocation}>
              Share demo location
            </button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2 className="card-title">What just happened</h2>
        {history.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
            Try a button above. Every action is saved by the backend and appears in the caregiver view.
          </p>
        ) : (
          <div className="list">
            {history.map((h, i) => (
              <div className="row" key={i}>
                <span>{h.label}</span>
                <span className="timestamp">{h.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
