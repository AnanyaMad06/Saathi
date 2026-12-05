"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  HeartHandshake,
  LockKeyhole,
  Play,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/app/providers";
import { runDemoScenario } from "@/lib/api";
import type { DemoScenarioResult } from "@/lib/types";

const SCENARIOS: { id: string; label: string }[] = [
  { id: "routine_checkin", label: "Routine check-in" },
  { id: "patient_reports_discomfort", label: "Patient reports discomfort" },
  { id: "patient_requests_help", label: "Patient requests help" },
  { id: "missed_checkin", label: "Missed check-in" },
  { id: "caregiver_acknowledges", label: "Caregiver acknowledges" },
  { id: "location_denied", label: "Location denied" },
  { id: "voice_unavailable", label: "Voice unavailable" },
  { id: "notification_failure", label: "Notification failure" },
  { id: "emergency_sandbox", label: "Emergency sandbox" },
];

export default function HomePage() {
  const router = useRouter();
  const { user, signIn, ready } = useAuth();
  const [email, setEmail] = useState("caregiver@example.com");
  const [password, setPassword] = useState("Saathi@123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DemoScenarioResult | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  async function quickLogin(role: "caregiver" | "patient") {
    setError("");
    setBusy(true);
    try {
      const creds =
        role === "caregiver"
          ? { email: "caregiver@example.com", password: "Saathi@123" }
          : { email: "meera@example.com", password: "Saathi@123" };
      await signIn(creds.email, creds.password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  async function playScenario(id: string) {
    setError("");
    setBusy(true);
    setResult(null);
    try {
      if (!user) {
        await signIn("caregiver@example.com", "Saathi@123");
      }
      const res = await runDemoScenario(id);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scenario failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div style={{ width: "100%", maxWidth: 980 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            color: "#fff",
            marginBottom: 26,
          }}
        >
          <div className="brand-mark">स</div>
          <div>
            <div style={{ fontSize: 26, fontWeight: 800 }}>Saathi</div>
            <div style={{ fontSize: 13, color: "#9fd1cd" }}>
              Multilingual wellness check-ins &amp; caregiver escalation
            </div>
          </div>
          <span className="demo-badge" style={{ marginLeft: "auto" }}>
            Demo Mode
          </span>
        </div>

        <div className="grid grid-2" style={{ alignItems: "start" }}>
          {/* Left: value + scenarios */}
          <div
            className="card"
            style={{ background: "rgba(255,255,255,.96)", padding: 26 }}
          >
            <HeartHandshake size={30} color="var(--primary)" />
            <h1
              style={{
                fontSize: 24,
                fontWeight: 800,
                margin: "12px 0 8px",
                letterSpacing: "-.4px",
              }}
            >
              Care that checks in.
            </h1>
            <p style={{ color: "var(--text-muted)", margin: "0 0 18px" }}>
              Saathi calls or messages a patient on a schedule, listens in their
              language, and alerts a trusted caregiver when a concerning signal
              appears. A human always makes the final call.
            </p>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 18,
              }}
            >
              <span className="badge badge-ok">English · हिन्दी · मराठी</span>
              <span className="badge badge-info">Deterministic safety engine</span>
              <span className="badge badge-neutral">Not a diagnostic tool</span>
            </div>

            <div className="card-head">
              <h2 className="card-title" style={{ margin: 0 }}>
                Try a live scenario
              </h2>
              <span className="timestamp">Runs real backend logic</span>
            </div>
            <div className="chips">
              {SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  className="chip"
                  disabled={busy}
                  onClick={() => playScenario(s.id)}
                >
                  <Play size={12} style={{ marginRight: 5 }} />
                  {s.label}
                </button>
              ))}
            </div>

            {result && (
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  background: "var(--primary-soft)",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {result.scenario.replace(/_/g, " ")}
                </div>
                <div style={{ fontSize: 13, color: "var(--text)", marginTop: 4 }}>
                  {result.message}
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: 12 }}
                  onClick={() => router.push("/alerts")}
                >
                  View in dashboard <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Right: login */}
          <div className="auth-card">
            <div className="auth-logo">स</div>
            <h2 className="auth-title">Welcome back</h2>
            <p className="auth-sub">Sign in to the caregiver console.</p>

            {error && <div className="error-box">{error}</div>}

            <form onSubmit={handleLogin}>
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  className="input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
              <button
                className="btn btn-primary"
                style={{ width: "100%" }}
                disabled={busy || !ready}
                type="submit"
              >
                <LockKeyhole size={16} /> {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <div className="auth-toggle">
              Quick demo access:{" "}
              <button
                className="btn btn-sm"
                style={{ marginLeft: 6 }}
                disabled={busy}
                onClick={() => quickLogin("caregiver")}
              >
                Caregiver
              </button>{" "}
              <button
                className="btn btn-sm"
                disabled={busy}
                onClick={() => quickLogin("patient")}
              >
                Patient
              </button>
            </div>

            <div className="demo-note">
              <ShieldCheck size={14} style={{ verticalAlign: -3, marginRight: 5 }} />
              Demo credentials: <b>caregiver@example.com</b> /{" "}
              <b>Saathi@123</b>. All data is fictional. Voice and notifications
              run in clearly labelled demo mode.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
