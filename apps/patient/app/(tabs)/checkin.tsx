import { useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, Text } from "react-native";
import { BigButton, Badge, Card, ErrorBox, Loading, Row, Screen } from "@/components/ui";
import { theme } from "@/constants/theme";
import { useAuth } from "@/store/auth";
import * as api from "@/services/api";

export default function CheckInTab() {
  const router = useRouter();
  const { user } = useAuth();
  const id = user?.id;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const patientQ = useQuery({
    queryKey: ["patient", id],
    queryFn: () => api.getPatient(id!),
    enabled: !!id,
  });

  async function start() {
    setError("");
    setBusy(true);
    try {
      const lang = patientQ.data?.patientProfile?.preferredLanguage || "en";
      const { session } = await api.createCheckIn(id!, lang);
      router.push({ pathname: "/checkin/[id]", params: { id: session.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start check-in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <Screen title="Check-in" subtitle="A gentle conversation about how you are doing.">
        {error ? <ErrorBox message={error} /> : null}

        <Card>
          <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 8 }}>
            Ready when you are
          </Text>
          <Text style={{ fontSize: 16, color: theme.muted, lineHeight: 23, marginBottom: 12 }}>
            Your answers stay private and are shared only with your trusted caregiver when a
            concern signal appears. You can speak or type.
          </Text>
          <Row label="Language" value={patientQ.data?.patientProfile?.preferredLanguage?.toUpperCase() || "—"} />
          <Row label="Monitoring" value={
            <Badge label={patientQ.data?.patientProfile?.monitoringEnabled ? "On" : "Paused"} tone={patientQ.data?.patientProfile?.monitoringEnabled ? "ok" : "neutral"} />
          } />
        </Card>

        <BigButton
          label={busy ? "Please wait…" : "Start a check-in now"}
          onPress={start}
          disabled={busy}
        />

        <Card style={{ backgroundColor: theme.primarySoft, borderColor: theme.primary }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: theme.primaryDark, lineHeight: 24 }}>
            Having trouble?
          </Text>
          <Text style={{ fontSize: 16, color: theme.text, lineHeight: 23, marginTop: 6 }}>
            Use the “I need help” button on the Home screen to notify your caregiver immediately.
            If it is an emergency, call your local emergency number.
          </Text>
        </Card>

        {patientQ.isLoading ? <Loading label="Loading preferences…" /> : null}
      </Screen>
    </ScrollView>
  );
}
