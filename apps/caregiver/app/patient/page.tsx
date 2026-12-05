"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Clock,
  HeartHandshake,
  MapPin,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Siren,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { runDemoScenario, demoPatientLogin, patientCall } from "@/lib/api";

type Session = { token: string; patientId: string; name: string };
type ChatTurn = { role: "saathi" | "patient"; text: string; time: string };

const VOICE_LANG = "en-US";
const SLOT_SECONDS = 30 * 60; // 30-minute scheduled check-in interval
const MAX_MISSED_BEFORE_CALL = 3;
const EMERGENCY_PHONE = "+918369575388";
const EMERGENCY_PHONE_DISPLAY = "+91 83695 75388";

interface SpeechRecognitionResultLike {
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function playRingTone(urgent = false) {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const beeps = urgent ? [880, 660, 880, 660] : [523, 659, 784];
    beeps.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? "sawtooth" : "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = ctx.currentTime + idx * 0.22;
      osc.start(start);
      osc.stop(start + 0.16);
    });
  } catch {
    // Audio playback blocked by browser autoplay policy
  }
}

function sendPushNotification(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

export default function PatientDemoPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [checkInId, setCheckInId] = useState("");
  const [conversation, setConversation] = useState<ChatTurn[]>([]);
  const [trackedNotes, setTrackedNotes] = useState<string[]>([]);
  const [history, setHistory] = useState<{ label: string; time: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(SLOT_SECONDS);
  const [incomingBuzz, setIncomingBuzz] = useState(false);
  const [missedCount, setMissedCount] = useState(0);
  const [emergencyCallState, setEmergencyCallState] = useState<{
    kind: "initiated" | "failed";
    message: string;
    callSid?: string;
    status?: string;
  } | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>("default");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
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
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // 30-minute check-in countdown timer
  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          triggerIncomingBuzz();
          return SLOT_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  });

  function log(label: string) {
    setHistory((h) => [{ label, time: new Date().toLocaleTimeString() }, ...h].slice(0, 10));
  }

  function appendTurn(role: "saathi" | "patient", text: string) {
    setConversation((prev) => [...prev, { role, text, time: new Date().toLocaleTimeString() }]);
  }

  function speak(text: string, onDone?: () => void) {
    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      onDone?.();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = VOICE_LANG;
    utterance.rate = 0.96;
    if (onDone) {
      utterance.onend = () => onDone();
    }
    window.speechSynthesis.speak(utterance);
  }

  async function enablePushNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setError("Browser notifications are not supported here.");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      sendPushNotification("Saathi Reminders Enabled", "You will receive a buzz every 30 minutes for wellness check-ins.");
      log("Browser push notifications enabled");
    }
  }

  function triggerIncomingBuzz() {
    setIncomingBuzz(true);
    playRingTone(false);
    sendPushNotification(
      "Saathi Wellness Check-in",
      "Time for your scheduled 30-minute check-in. Tap to talk with Saathi."
    );
    log("Scheduled 30-min check-in buzz triggered");
  }

  async function handleMissedSlot() {
    const nextMissed = missedCount + 1;
    setMissedCount(nextMissed);
    setIncomingBuzz(false);
    log(`Missed check-in slot (${nextMissed}/${MAX_MISSED_BEFORE_CALL})`);

    if (nextMissed >= MAX_MISSED_BEFORE_CALL) {
      await triggerEmergencyPhoneCall(
        `Emergency Call to Son (${EMERGENCY_PHONE_DISPLAY}): "${session?.name || "Sarla Chavan"} has missed ${nextMissed} scheduled check-ins and is not responding."`
      );
    } else {
      playRingTone(false);
      sendPushNotification(
        "Missed Check-in Warning",
        `You missed ${nextMissed} of ${MAX_MISSED_BEFORE_CALL} check-ins. Missing 3 triggers an emergency call home.`
      );
    }
  }

  async function triggerEmergencyPhoneCall(callMessage: string) {
    if (!session) {
      setEmergencyCallState({
        kind: "failed",
        message: "CALL FAILED — Not signed in.",
      });
      return;
    }

    try {
      await runDemoScenario("patient_requests_help", session.patientId, session.token);
      const callRes = await patientCall.emergencyCall(
        session.token,
        EMERGENCY_PHONE,
        `Urgent Saathi alert for ${session.name}. ${callMessage}`
      );
      if (callRes.ok && callRes.callSid) {
        playRingTone(true);
        setEmergencyCallState({
          kind: "initiated",
          message: callMessage,
          callSid: callRes.callSid,
          status: callRes.status || "queued",
        });
        sendPushNotification("Saathi Call Initiated", `Calling ${EMERGENCY_PHONE_DISPLAY} (SID: ${callRes.callSid})`);
        speak(`Emergency call initiated to ${session.name}'s son.`);
        log(`Twilio CALL INITIATED (SID: ${callRes.callSid})`);

        // Poll Twilio call progress for up to 20s
        const sid = callRes.callSid;
        let polls = 0;
        const pollTimer = setInterval(async () => {
          polls += 1;
          try {
            const st = await patientCall.callStatus(session.token, sid);
            if (st.ok && st.status) {
              setEmergencyCallState((prev) =>
                prev && prev.callSid === sid ? { ...prev, status: st.status } : prev
              );
              if (["completed", "failed", "busy", "no-answer", "canceled"].includes(st.status)) {
                clearInterval(pollTimer);
                log(`Twilio call status: ${st.status}`);
              }
            }
          } catch {
            // ignore transient poll errors
          }
          if (polls >= 10) clearInterval(pollTimer);
        }, 2000);
      } else {
        const errMsg = callRes.error || "Twilio did not return a Call SID.";
        setEmergencyCallState({
          kind: "failed",
          message: errMsg,
        });
        setError(`CALL FAILED: ${errMsg}`);
        log(`Twilio CALL FAILED: ${errMsg}`);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Emergency call request failed.";
      setEmergencyCallState({
        kind: "failed",
        message: errMsg,
      });
      setError(`CALL FAILED: ${errMsg}`);
      log(`Twilio CALL FAILED: ${errMsg}`);
    }
  }

  async function sos() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      await triggerEmergencyPhoneCall(
        `SOS Emergency Call to Son (${EMERGENCY_PHONE_DISPLAY}): "${session.name} pressed I Need Help. Please call or check in immediately."`
      );
    } finally {
      setBusy(false);
    }
  }

  async function startCheckIn() {
    if (!session) return;
    setIncomingBuzz(false);
    setMissedCount(0);
    setBusy(true);
    setError("");
    try {
      const res = await patientCall.createCheckIn(session.token, session.patientId);
      setCheckInId(res.session.id);
      setConversation([]);
      setTrackedNotes([]);
      const greeting = "Hello! How are you feeling right now? Tell me anything on your mind, and say stop when you are done.";
      appendTurn("saathi", greeting);
      log("Voice check-in started (30-min slot)");
      speak(greeting, () => {
        if (autoListen) startListening(res.session.id);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start check-in");
    } finally {
      setBusy(false);
    }
  }

  function extractWellnessNotes(text: string) {
    const lower = text.toLowerCase();
    const notes: string[] = [];
    if (lower.includes("dizz")) notes.push("Symptom: Dizziness");
    if (lower.includes("pain") || lower.includes("ache")) notes.push("Symptom: Pain reported");
    if (lower.includes("fever") || lower.includes("sick") || lower.includes("unwell")) notes.push("Symptom: Feeling unwell");
    if (lower.includes("water") || lower.includes("drink")) notes.push("Hydration discussed");
    if (lower.includes("sleep") || lower.includes("tired")) notes.push("Sleep/energy tracked");
    if (lower.includes("med") || lower.includes("pill")) notes.push("Medication checked");
    if (notes.length > 0) {
      setTrackedNotes((prev) => Array.from(new Set([...prev, ...notes])));
    }
  }

  async function submitTranscript(spokenText: string, activeSessionId?: string) {
    const sid = activeSessionId || checkInId;
    if (!session || !sid || !spokenText.trim()) return;
    const cleaned = spokenText.trim();
    const lower = cleaned.toLowerCase();
    const wantsToStop =
      lower.includes("stop") ||
      lower.includes("bye") ||
      lower.includes("that's all") ||
      lower.includes("nothing else");

    appendTurn("patient", cleaned);
    extractWellnessNotes(cleaned);
    setTranscript("");
    setBusy(true);
    setError("");
    try {
      const res = await patientCall.respond(session.token, sid, cleaned);
      appendTurn("saathi", res.aiResponse);
      log(res.decision.action === "ESCALATE" ? "Concern reported → caregiver alerted" : "Wellness turn recorded");
      speak(res.aiResponse, () => {
        if (!wantsToStop && autoListen) {
          startListening(sid);
        }
      });
      if (wantsToStop) {
        setCheckInId("");
        log("Check-in completed by patient");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send response");
    } finally {
      setBusy(false);
    }
  }

  function startListening(activeSessionId?: string) {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Speech recognition is not supported in this browser. Use Chrome or Edge, or type below.");
      return;
    }

    recognitionRef.current?.stop();
    setError("");
    const rec = new SpeechRec();
    rec.lang = VOICE_LANG;
    rec.interimResults = true;
    rec.continuous = false;

    let latestText = "";
    rec.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        parts.push(event.results[i][0].transcript);
      }
      latestText = parts.join(" ").trim();
      setTranscript(latestText);
    };

    rec.onerror = (ev) => {
      setListening(false);
      if (ev.error && ev.error !== "aborted" && ev.error !== "no-speech") {
        setError(`Microphone error: ${ev.error}. Check browser mic permission.`);
      }
    };

    rec.onend = () => {
      setListening(false);
      if (latestText) {
        submitTranscript(latestText, activeSessionId);
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    startListening();
  }

  function endConversation() {
    recognitionRef.current?.stop();
    setListening(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setCheckInId("");
    log("Check-in ended & saved");
  }

  async function shareLocation() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      await patientCall.shareLocation(session.token, session.patientId);
      const msg = "Demo location shared. Caregivers see it with its capture time.";
      appendTurn("saathi", msg);
      speak(msg);
      log("Demo location shared");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share location");
    } finally {
      setBusy(false);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 28 }}>
      <div className="topbar">
        <div>
          <h1 className="page-title">Patient Voice Agent</h1>
          <p className="page-sub">
            {session ? `Signed in as ${session.name}` : "Opening your session…"} · Missed slots: {missedCount}/{MAX_MISSED_BEFORE_CALL}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-sm" onClick={enablePushNotifications}>
            <Bell size={14} /> {notifPermission === "granted" ? "Push On" : "Enable Buzz"}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setAutoListen((a) => !a)}>
            {autoListen ? "Auto-Listen: ON" : "Auto-Listen: OFF"}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setVoiceEnabled((v) => !v)}>
            {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {voiceEnabled ? "Voice On" : "Muted"}
          </button>
          <Link href="/dashboard" className="btn btn-sm">
            <ArrowLeft size={14} /> Caregiver view
          </Link>
        </div>
      </div>

      {emergencyCallState && (
        <div
          className="card"
          style={{
            background: emergencyCallState.kind === "initiated" ? "#0f766e" : "#7f1d1d",
            color: "#fff",
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <PhoneCall size={22} />
            <div>
              <strong>
                {emergencyCallState.kind === "initiated"
                  ? `CALL INITIATED (${emergencyCallState.status || "queued"})`
                  : "CALL FAILED"}
              </strong>
              <div style={{ fontSize: 13, opacity: 0.92 }}>
                {emergencyCallState.message}
                {emergencyCallState.callSid ? ` · SID: ${emergencyCallState.callSid}` : ""}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <a
              href={`tel:${EMERGENCY_PHONE}`}
              className="btn btn-sm"
              style={{ background: "#fff", color: "#0f172a" }}
            >
              <PhoneCall size={14} /> Dial {EMERGENCY_PHONE_DISPLAY}
            </a>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setEmergencyCallState(null)}
            >
              <PhoneOff size={14} /> Dismiss
            </button>
          </div>
        </div>
      )}

      {incomingBuzz && (
        <div
          className="card"
          style={{
            background: "var(--primary-soft)",
            border: "2px solid var(--primary)",
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <strong>Incoming Saathi 30-Min Check-in Buzz</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
              Answer to start your voice conversation, or miss to test escalation ({missedCount}/{MAX_MISSED_BEFORE_CALL}).
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={startCheckIn}>
              <Mic size={14} /> Answer &amp; Talk
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleMissedSlot}>
              Miss Slot
            </button>
          </div>
        </div>
      )}

      {error && <div className="error-box" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>
              <HeartHandshake size={17} style={{ verticalAlign: -3, marginRight: 6 }} />
              Conversational Voice Check-in
            </h2>
            <span className="timestamp" style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Clock size={12} /> Next buzz: {mm}:{ss}
            </span>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={busy || !session}
              onClick={startCheckIn}
            >
              <Mic size={16} /> {checkInId ? "Restart Check-in" : "Start Voice Check-in"}
            </button>
            {checkInId && (
              <button type="button" className="btn" onClick={endConversation}>
                <Square size={14} /> Stop
              </button>
            )}
          </div>

          <button
            type="button"
            className={listening ? "btn btn-danger" : "btn btn-primary"}
            style={{ width: "100%", marginTop: 8 }}
            disabled={busy || !checkInId}
            onClick={toggleVoiceInput}
          >
            {listening ? <MicOff size={16} /> : <Mic size={16} />}
            {listening ? "Listening… Speak now (click to send)" : "Tap to Speak (Mic)"}
          </button>

          <div
            style={{
              marginTop: 14,
              maxHeight: 220,
              overflowY: "auto",
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: 10,
              background: "var(--surface-muted)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {conversation.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>
                Start a voice check-in to have a multi-turn wellness conversation with Saathi.
              </p>
            ) : (
              conversation.map((turn, idx) => (
                <div
                  key={idx}
                  style={{
                    alignSelf: turn.role === "patient" ? "flex-end" : "flex-start",
                    background: turn.role === "patient" ? "var(--primary)" : "#fff",
                    color: turn.role === "patient" ? "#fff" : "var(--text)",
                    border: turn.role === "patient" ? "none" : "1px solid var(--border)",
                    borderRadius: 10,
                    padding: "8px 10px",
                    maxWidth: "88%",
                    fontSize: 13,
                  }}
                >
                  <strong>{turn.role === "saathi" ? "Saathi" : "You"}:</strong> {turn.text}
                </div>
              ))
            )}
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="transcript">Live transcript / type fallback</label>
            <textarea
              id="transcript"
              className="textarea"
              rows={2}
              placeholder="Speak with mic or type here..."
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
          </div>
          <button
            className="btn"
            style={{ width: "100%" }}
            disabled={busy || !checkInId || !transcript.trim()}
            onClick={() => submitTranscript(transcript)}
          >
            Send response
          </button>
        </div>

        <div>
          <div className="card">
            <h2 className="card-title">30-Min Schedule &amp; Missed-Call Demo</h2>
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
              Saathi buzzes every 30 minutes. Missing {MAX_MISSED_BEFORE_CALL} slots triggers a real-time emergency call to your family contact.
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={triggerIncomingBuzz}>
                <Bell size={14} /> Test 30-Min Buzz Now
              </button>
              <button type="button" className="btn btn-danger btn-sm" style={{ flex: 1 }} onClick={handleMissedSlot}>
                Simulate Missed ({missedCount}/{MAX_MISSED_BEFORE_CALL})
              </button>
            </div>
          </div>

          <div className="card" style={{ borderLeft: "4px solid var(--danger)" }}>
            <h2 className="card-title">
              <Siren size={17} style={{ verticalAlign: -3, marginRight: 6 }} />
              SOS &amp; Emergency Phone Call
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
              Creates a caregiver alert and calls her son ({EMERGENCY_PHONE_DISPLAY}) immediately.
            </p>
            <button className="btn btn-danger" style={{ width: "100%", marginTop: 8 }} disabled={busy || !session} onClick={sos}>
              <PhoneCall size={15} /> SOS — Call Emergency Contact
            </button>
          </div>

          <div className="card">
            <h2 className="card-title">Tracked Wellness Record</h2>
            {trackedNotes.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                Symptoms, hydration, sleep, and medication notes appear here automatically as you talk.
              </p>
            ) : (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {trackedNotes.map((n, i) => (
                  <span key={i} className="demo-badge">{n}</span>
                ))}
              </div>
            )}
            <button className="btn btn-sm" style={{ width: "100%", marginTop: 10 }} disabled={busy || !session} onClick={shareLocation}>
              <MapPin size={14} /> Share demo location
            </button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2 className="card-title">Activity &amp; Escalation Log</h2>
        {history.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
            Every voice turn, buzz, missed slot, and emergency call is logged here and synced to the caregiver dashboard.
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
