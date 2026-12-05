import { useCallback, useEffect, useState } from "react";
import { useRouter, useFocusEffect } from "expo-router";
import { ScrollView, RefreshControl, Text, View } from "react-native";
import * as Location from "expo-location";
import { useQuery } from "@tanstack/react-query";
import { BigButton, Badge, Card, ErrorBox, Loading, Row, Screen } from "@/components/ui";
import { useAuth } from "@/store/auth";
import { theme } from "@/constants/theme";
import * as api from "@/services/api";

export default function HomeScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const patientId = user?.id;
  const [locStatus, setLocStatus] = useState("unknown");
  const [helpMessage, setHelpMessage] = useState("");
  const [starting, setStarting] = useState(false);

  const patientQ = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => api.getPatient(patientId!),
    enabled: !!patientId,
  });
  const schedulesQ = useQuery({
    queryKey: ["schedules", patientId],
    queryFn: () => api.getSchedules(patientId!),
    enabled: !!patientId,
  });
  const checkInsQ = useQuery({
    queryKey: ["checkins", patientId],
    queryFn: () => api.getCheckIns(patientId!),
    enabled: !!patientId,
  });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const p = await Location.getForegroundPermissionsAsync();
          if (active) setLocStatus(p.granted ? "granted" : p.canAskAgain ? "not_asked" : "denied");
        } catch {
          if (active) setLocStatus("unavailable");
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  async function startCheckIn() {
    if (!patientId) return;
    setStarting(true);
    setHelpMessage("");
    try {
      const profile = patientQ.data?.patientProfile;
      const language = profile?.preferredLanguage || "en";
      const { session } = await api.createCheckIn(patientId, language);
      router.push({ pathname: "/checkin/[id]", params: { id: session.id } });
    } catch (err) {
      setHelpMessage(err instanceof Error ? err.message : "Could not start check-in");
    } finally {
      setStarting(false);
    }
  }

  async function requestHelp() {
    if (!patientId) return;
    setStarting(true);
    try {
      const res = await api.runDemoScenario("patient_requests_help", patientId);
      setHelpMessage(res.message || "Your caregiver has been notified.");
      checkInsQ.refetch();
    } catch (err) {
      setHelpMessage(err instanceof Error ? err.message : "Could not send help request");
    } finally {
      setStarting(false);
    }
  }

  const profile = patientQ.data?.patientProfile;
  const schedule = schedulesQ.data?.find((s: any) => s.enabled) || schedulesQ.data?.[0];
  const recent = checkInsQ.data?.[0];
  const refreshing =
    patientQ.isFetching || schedulesQ.isFetching || checkInsQ.isFetching;

  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            patientQ.refetch();
            schedulesQ.refetch();
            checkInsQ.refetch();
          }}
        />
      }
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <Screen>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 28, fontWeight: "800", color: theme.text }}>
              Namaste, {user?.name?.split(" ")[0]}
            </Text>
            <Text style={{ fontSize: 17, color: theme.muted, marginTop: 2 }}>
              How are you feeling today?
            </Text>
          </View>
          <Badge label="DEMO" tone="warn" />
        </View>

        {(patientQ.isError || schedulesQ.isError) && (
          <View style={{ marginTop: 14 }}>
            <ErrorBox
              message={(patientQ.error || schedulesQ.error) instanceof Error
                ? ((patientQ.error || schedulesQ.error) as Error).message
                : "Could not load your information"}
            />
          </View>
        )}

        <View style={{ marginTop: 20 }} />

        <Card>
          <Row label="Monitoring" value={
            profile?.monitoringEnabled ? <Badge label="On" tone="ok" /> : <Badge label="Paused" tone="neutral" />
          } />
          <Row label="Language" value={profile?.preferredLanguage?.toUpperCase() || "—"} />
          <Row
            label="Next check-in"
            value={
              schedule?.nextScheduledAt
                ? new Date(schedule.nextScheduledAt).toLocaleString()
                : "Not scheduled"
            }
          />
          <Row label="Caregiver" value={
            patientQ.data?.relationshipsAsPatient?.length
              ? <Badge label="Connected" tone="ok" />
              : <Badge label="Not linked" tone="warn" />
          } />
          <Row label="Location" value={
            locStatus === "granted"
              ? <Badge label="Available" tone="ok" />
              : locStatus === "denied"
                ? <Badge label="Denied" tone="danger" />
                : <Badge label="Not shared" tone="neutral" />
          } />
        </Card>

        {patientQ.isLoading ? (
          <Loading label="Loading your profile…" />
        ) : null}

        <BigButton
          label={starting ? "Please wait…" : "Start wellness check-in"}
          onPress={startCheckIn}
          disabled={starting}
          accessibilityLabel="Start wellness check-in"
        />

        <BigButton
          label="I need help"
          tone="danger"
          onPress={requestHelp}
          disabled={starting}
          accessibilityLabel="I need help — notify my caregiver"
        />

        {helpMessage ? (
          <Card style={{ backgroundColor: theme.okSoft, borderColor: theme.ok }}>
            <Text style={{ fontSize: 16, color: theme.ok, fontWeight: "700", lineHeight: 23 }}>
              {helpMessage}
            </Text>
            <Text style={{ fontSize: 14, color: theme.muted, marginTop: 6 }}>
              A real emergency requires calling your local emergency number. Saathi does not dispatch services.
            </Text>
          </Card>
        ) : null}

        <View style={{ marginTop: 6 }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: theme.text, marginBottom: 10 }}>
            Recent check-in
          </Text>
          <Card>
            {checkInsQ.isLoading ? (
              <Loading />
            ) : recent ? (
              <>
                <Row label="Outcome" value={recent.outcome || recent.status} />
                <Row label="When" value={new Date(recent.scheduledAt).toLocaleString()} />
                <Row label="Status" value={<Badge label={recent.status} tone={recent.status === "COMPLETED" ? "ok" : "neutral"} />} />
                {recent.escalation && (
                  <Row label="Caregiver follow-up" value={<Badge label={recent.escalation.status} tone="info" />} />
                )}
              </>
            ) : (
              <Text style={{ fontSize: 16, color: theme.muted }}>
                No check-ins yet. Start your first one above.
              </Text>
            )}
          </Card>
        </View>

        <Text style={{ fontSize: 13, color: theme.muted, textAlign: "center", marginTop: 14, lineHeight: 19 }}>
          Saathi is not a medical device. In an emergency, call your local emergency number.
        </Text>
      </Screen>
    </ScrollView>
  );
}
