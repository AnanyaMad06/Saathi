import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ScrollView, Pressable, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { BigButton, Badge, Card, ErrorBox, Loading, Row, Screen } from "@/components/ui";
import { LANGUAGES, theme, type LanguageCode } from "@/constants/theme";
import { useAuth } from "@/store/auth";
import * as api from "@/services/api";

const SCENARIOS = [
  { id: "routine_checkin", label: "Routine check-in" },
  { id: "patient_reports_discomfort", label: "Report discomfort" },
  { id: "patient_requests_help", label: "Request help" },
  { id: "missed_checkin", label: "Missed check-in" },
  { id: "emergency_sandbox", label: "Emergency sandbox" },
];

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const id = user?.id;
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("Family");
  const [interval, setInterval] = useState("60");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const patientQ = useQuery({
    queryKey: ["patient", id],
    queryFn: () => api.getPatient(id!),
    enabled: !!id,
  });
  const schedulesQ = useQuery({
    queryKey: ["schedules", id],
    queryFn: () => api.getSchedules(id!),
    enabled: !!id,
  });

  const profile = patientQ.data?.patientProfile;
  const schedule = schedulesQ.data?.find((s: any) => s.enabled) || schedulesQ.data?.[0];
  const relationships = patientQ.data?.relationshipsAsPatient || [];

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["patient", id] });
    qc.invalidateQueries({ queryKey: ["schedules", id] });
  }

  async function updateLanguage(lang: LanguageCode) {
    setErr("");
    try {
      await api.updatePatient(id!, { preferredLanguage: lang });
      invalidate();
      setMsg(`Language set to ${lang.toUpperCase()}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update language");
    }
  }

  async function toggleMonitoring() {
    setErr("");
    try {
      await api.updatePatient(id!, { monitoringEnabled: !profile?.monitoringEnabled });
      invalidate();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update monitoring");
    }
  }

  async function saveSchedule() {
    setErr("");
    setBusy(true);
    try {
      const minutes = Math.max(15, Math.min(10080, Number(interval) || 60));
      await api.createSchedule(id!, {
        frequencyMinutes: minutes,
        timeZone: "Asia/Kolkata",
        enabled: true,
      });
      invalidate();
      setMsg(`Check-ins scheduled every ${minutes} minutes.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save schedule");
    } finally {
      setBusy(false);
    }
  }

  async function addCaregiver() {
    setErr("");
    setBusy(true);
    try {
      await api.addCaregiver(id!, email.trim(), relationship);
      setEmail("");
      invalidate();
      setMsg("Caregiver invited. Verification is pending.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not add caregiver");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(relId: string) {
    setErr("");
    try {
      await api.revokeCaregiver(id!, relId);
      invalidate();
      setMsg("Caregiver access revoked.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not revoke access");
    }
  }

  async function enableLocation() {
    setErr("");
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setMsg("Location permission denied. No location was captured or shared.");
        setBusy(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      await api.shareLocation({
        patientId: id!,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? undefined,
        consentContext: "settings_consent",
        simulated: false,
      });
      setMsg("Location captured and shared with authorized caregivers.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not capture location");
    } finally {
      setBusy(false);
    }
  }

  async function demoLocation() {
    setErr("");
    setBusy(true);
    try {
      await api.shareLocation({
        patientId: id!,
        latitude: 19.076,
        longitude: 72.8777,
        accuracy: 10,
        consentContext: "demo_location",
        simulated: true,
      });
      setMsg("Demo location (Mumbai) saved. Clearly labelled as simulated.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save demo location");
    } finally {
      setBusy(false);
    }
  }

  async function runScenario(scenario: string) {
    setErr("");
    setBusy(true);
    try {
      const res = await api.runDemoScenario(scenario, id);
      setMsg(res.message || "Scenario completed.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Scenario failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <Screen title="Settings" subtitle="Your preferences, schedule and trusted people.">
        {msg ? (
          <Card style={{ backgroundColor: theme.okSoft, borderColor: theme.ok }}>
            <Text style={{ color: theme.ok, fontSize: 16, fontWeight: "700" }}>{msg}</Text>
          </Card>
        ) : null}
        {err ? <ErrorBox message={err} /> : null}

        {patientQ.isLoading ? <Loading /> : null}

        <Card>
          <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 10 }}>
            Language
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {LANGUAGES.map((l) => (
              <Pressable
                key={l.code}
                onPress={() => updateLanguage(l.code)}
                style={{
                  flex: 1,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: profile?.preferredLanguage === l.code ? theme.primary : theme.border,
                  backgroundColor: profile?.preferredLanguage === l.code ? theme.primarySoft : theme.surface,
                  paddingVertical: 12,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: "700", color: profile?.preferredLanguage === l.code ? theme.primaryDark : theme.text }}>
                  {l.native}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card>
          <Row label="Monitoring" value={
            <Pressable onPress={toggleMonitoring}>
              <Badge label={profile?.monitoringEnabled ? "On — tap to pause" : "Paused — tap to resume"} tone={profile?.monitoringEnabled ? "ok" : "neutral"} />
            </Pressable>
          } />
          <Row label="Consent" value={<Badge label={profile?.consentStatus || "PENDING"} tone={(profile?.consentStatus === "GRANTED") ? "ok" : "warn"} />} />
        </Card>

        <Card>
          <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 8 }}>
            Check-in schedule
          </Text>
          <Row label="Interval" value={schedule ? `${schedule.frequencyMinutes} min` : "None"} />
          <Row label="Next check-in" value={schedule?.nextScheduledAt ? new Date(schedule.nextScheduledAt).toLocaleString() : "—"} />
          <Text style={{ fontSize: 15, color: theme.muted, marginVertical: 10, lineHeight: 21 }}>
            Check-in interval in minutes (15–10080):
          </Text>
          <TextInput
            keyboardType="numeric"
            value={interval}
            onChangeText={setInterval}
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 12, fontSize: 17 }}
          />
          <View style={{ marginTop: 10 }}>
            <BigButton label={busy ? "Saving…" : "Save schedule"} onPress={saveSchedule} disabled={busy} />
          </View>
          <Text style={{ fontSize: 13, color: theme.muted, marginTop: 8, lineHeight: 19 }}>
            Quiet hours: 22:00–07:00. Reminders rely on Android notifications; the OS may delay or
            suppress them. Saathi never starts audio without your action.
          </Text>
        </Card>

        <Card>
          <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 10 }}>
            Trusted caregivers
          </Text>
          {relationships.length === 0 ? (
            <Text style={{ fontSize: 16, color: theme.muted, marginBottom: 12 }}>
              No caregivers linked yet.
            </Text>
          ) : (
            relationships.map((r: any) => (
              <View key={r.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 }}>
                <View>
                  <Text style={{ fontSize: 17, fontWeight: "700", color: theme.text }}>{r.caregiver.name}</Text>
                  <Text style={{ fontSize: 14, color: theme.muted }}>{r.relationship} · {r.verificationStatus}</Text>
                </View>
                <Pressable onPress={() => revoke(r.id)}>
                  <Badge label="Revoke" tone="danger" />
                </Pressable>
              </View>
            ))
          )}
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Caregiver email"
            autoCapitalize="none"
            keyboardType="email-address"
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 12, fontSize: 17, marginTop: 10 }}
          />
          <TextInput
            value={relationship}
            onChangeText={setRelationship}
            placeholder="Relationship (e.g. Daughter)"
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 12, fontSize: 17, marginTop: 8 }}
          />
          <View style={{ marginTop: 10 }}>
            <BigButton label="Add caregiver" tone="outline" onPress={addCaregiver} disabled={busy || !email.trim()} />
          </View>
        </Card>

        <Card>
          <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 8 }}>
            Location sharing
          </Text>
          <Text style={{ fontSize: 15, color: theme.muted, lineHeight: 22, marginBottom: 10 }}>
            Saathi asks for location only when you choose to share it, so a caregiver can see your
            last known position during an alert. You can deny permission and still use everything else.
          </Text>
          <BigButton label="Share my current location" onPress={enableLocation} disabled={busy} />
          <BigButton label="Save demo location" tone="outline" onPress={demoLocation} disabled={busy} />
          <Text style={{ fontSize: 13, color: theme.muted, marginTop: 6 }}>
            Demo location is clearly labelled and not your real position.
          </Text>
        </Card>

        <Card>
          <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 10 }}>
            Demo scenarios
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {SCENARIOS.map((s) => (
              <Pressable key={s.id} onPress={() => runScenario(s.id)} disabled={busy}
                style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Text style={{ color: theme.primary, fontWeight: "700", fontSize: 14 }}>{s.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <BigButton label="Sign out" tone="outline" onPress={signOut} />
        <Text style={{ fontSize: 12, color: theme.muted, textAlign: "center", marginTop: 12 }}>
          Saathi · Demo build · Not a medical device
        </Text>
      </Screen>
    </ScrollView>
  );
}
