import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ScrollView,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Audio } from "expo-av";
import { BigButton, Badge, Card, ErrorBox, Loading, Screen } from "@/components/ui";
import { LANGUAGES, theme, type LanguageCode } from "@/constants/theme";
import { useAuth } from "@/store/auth";
import * as api from "@/services/api";

type Session = {
  id: string;
  status: string;
  language: string;
  transcript?: string | null;
  outcome?: string | null;
  escalation?: { status: string; severity: string } | null;
};

export default function CheckInScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [session, setSession] = useState<Session | null>(null);
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("idle"); // idle | listening | processing | done
  const [aiText, setAiText] = useState("");
  const [decision, setDecision] = useState<any>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [micState, setMicState] = useState("unknown");
  const recording = useRef<Audio.Recording | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.getCheckIn(id);
        if (!active) return;
        setSession(res);
        setLanguage((res.language as LanguageCode) || "en");
        await Audio.requestPermissionsAsync();
        const perm = await Audio.getPermissionsAsync();
        if (active) setMicState(perm.granted ? "granted" : "denied");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load session");
      }
    })();
    return () => {
      active = false;
      if (recording.current) recording.current.stopAndUnloadAsync().catch(() => {});
    };
  }, [id]);

  async function startRecording() {
    setError("");
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setMicState("denied");
        setError("Microphone permission is needed to record your voice. You can type instead.");
        return;
      }
      setMicState("granted");
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      await rec.startAsync();
      recording.current = rec;
      setStatus("listening");
      setAiText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start recording");
    }
  }

  async function stopRecording() {
    try {
      if (recording.current) {
        await recording.current.stopAndUnloadAsync();
        recording.current = null;
      }
      setStatus("idle");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not stop recording");
    }
  }

  async function sendResponse() {
    if (!text.trim()) {
      setError("Please type what you want to say, or use the microphone.");
      return;
    }
    setBusy(true);
    setStatus("processing");
    setError("");
    try {
      const res = await api.respond(id, text.trim(), language);
      setAiText(res.aiResponse);
      setDecision(res.decision);
      setStatus("done");
      setSession((s) =>
        s ? { ...s, escalation: res.escalation ? { status: "CREATED", severity: res.escalation.severity } : s.escalation } : s
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send response");
      setStatus("idle");
    } finally {
      setBusy(false);
    }
  }

  async function finish(escalated: boolean) {
    setBusy(true);
    try {
      await api.completeCheckIn(id, escalated ? "ESCALATED" : "ROUTINE_COMPLETED");
      router.replace("/(tabs)/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete check-in");
    } finally {
      setBusy(false);
    }
  }

  async function needHelp() {
    setBusy(true);
    try {
      const res = await api.runDemoScenario("patient_requests_help", user?.id);
      setAiText(`[DEMO] ${res.message}`);
      setDecision({ action: "ESCALATE" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send help request");
    } finally {
      setBusy(false);
    }
  }

  if (!session) {
    return (
      <Screen>
        {error ? <ErrorBox message={error} /> : <Loading label="Preparing your check-in…" />}
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <Screen title="Wellness check-in" subtitle="Take your time. There is no rush.">
          <Card>
            <Text style={{ fontSize: 16, color: theme.muted, marginBottom: 8 }}>Language / भाषा / भाषा</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {LANGUAGES.map((l) => (
                <View
                  key={l.code}
                  style={{
                    flex: 1,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: language === l.code ? theme.primary : theme.border,
                    backgroundColor: language === l.code ? theme.primarySoft : theme.surface,
                    paddingVertical: 10,
                    alignItems: "center",
                  }}
                >
                  <Text
                    onPress={() => setLanguage(l.code)}
                    style={{ fontSize: 16, fontWeight: "700", color: language === l.code ? theme.primaryDark : theme.text }}
                  >
                    {l.native}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <Card style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: theme.text, marginBottom: 6 }}>
              {status === "listening"
                ? "● Listening… tap Stop when finished"
                : status === "processing"
                  ? "Thinking…"
                  : "Speak or type your answer"}
            </Text>
            <Text style={{ fontSize: 15, color: theme.muted, textAlign: "center" }}>
              {micState === "granted"
                ? "Microphone ready. Audio is captured only while you tap Record."
                : micState === "denied"
                  ? "Microphone not available — use the text box below."
                  : "Checking microphone access…"}
            </Text>
            {status === "listening" && (
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: theme.danger,
                  marginTop: 14,
                }}
              />
            )}
            <View style={{ marginTop: 12, width: "100%" }}>
              {status === "listening" ? (
                <BigButton label="Stop recording" tone="danger" onPress={stopRecording} />
              ) : (
                <BigButton label="Record voice" onPress={startRecording} />
              )}
            </View>
          </Card>

          <Card>
            <Text style={{ fontSize: 17, fontWeight: "700", color: theme.text, marginBottom: 8 }}>
              Your response (text or after speaking)
            </Text>
            <TextInput
              multiline
              numberOfLines={4}
              value={text}
              onChangeText={setText}
              placeholder="For example: I am feeling well today."
              style={{
                borderWidth: 1,
                borderColor: theme.border,
                borderRadius: 12,
                padding: 14,
                fontSize: 17,
                minHeight: 100,
                textAlignVertical: "top",
                color: theme.text,
              }}
            />
            <View style={{ marginTop: 10 }}>
              <BigButton label="Send response" onPress={sendResponse} disabled={busy || status === "processing"} />
            </View>
          </Card>

          {error ? <ErrorBox message={error} /> : null}

          {aiText ? (
            <Card style={{ backgroundColor: theme.primarySoft, borderColor: theme.primary }}>
              <Badge label="SAATHI (DEMO VOICE)" tone="info" />
              <Text style={{ fontSize: 17, color: theme.text, lineHeight: 25, marginTop: 10 }}>
                {aiText}
              </Text>
              {decision?.action === "ESCALATE" && (
                <Text style={{ fontSize: 15, color: theme.danger, fontWeight: "700", marginTop: 10 }}>
                  A caregiver has been notified. This is not emergency dispatch.
                </Text>
              )}
            </Card>
          ) : null}

          <BigButton label="I need help now" tone="danger" onPress={needHelp} disabled={busy} />

          <BigButton
            label="Finish check-in"
            tone="outline"
            onPress={() => finish(decision?.action === "ESCALATE")}
            disabled={busy}
          />

          <Text style={{ fontSize: 13, color: theme.muted, textAlign: "center", marginTop: 10, lineHeight: 19 }}>
            Voice responses in this demo are scripted and clearly labelled. In an emergency, call your local emergency number.
          </Text>
        </Screen>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
