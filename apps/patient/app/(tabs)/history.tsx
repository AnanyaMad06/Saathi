import { useQuery } from "@tanstack/react-query";
import { ScrollView, Text, View } from "react-native";
import { Badge, Card, Empty, ErrorBox, Loading, Screen } from "@/components/ui";
import { theme } from "@/constants/theme";
import { useAuth } from "@/store/auth";
import * as api from "@/services/api";

export default function HistoryScreen() {
  const { user } = useAuth();
  const id = user?.id;

  const checkIns = useQuery({
    queryKey: ["checkins", id],
    queryFn: () => api.getCheckIns(id!),
    enabled: !!id,
  });
  const escalations = useQuery({
    queryKey: ["escalations", id],
    queryFn: () => api.getEscalations(id!),
    enabled: !!id,
  });

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <Screen title="History" subtitle="Your check-ins and caregiver follow-ups.">
        <Text style={{ fontSize: 20, fontWeight: "800", color: theme.text, marginBottom: 10 }}>
          Check-ins
        </Text>
        {checkIns.isLoading ? (
          <Loading />
        ) : checkIns.isError ? (
          <ErrorBox message={(checkIns.error as Error).message} />
        ) : (checkIns.data || []).length === 0 ? (
          <Card>
            <Empty text="No check-ins recorded yet." />
          </Card>
        ) : (
          (checkIns.data || []).map((c: any) => (
            <Card key={c.id}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: theme.text }}>
                  {c.outcome || c.status}
                </Text>
                <Badge label={c.status} tone={c.status === "COMPLETED" ? "ok" : "neutral"} />
              </View>
              <Text style={{ fontSize: 15, color: theme.muted, marginTop: 4 }}>
                {new Date(c.scheduledAt).toLocaleString()} · {c.language?.toUpperCase()}
              </Text>
              {c.escalation && (
                <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontSize: 15, color: theme.muted }}>Caregiver follow-up:</Text>
                  <Badge label={c.escalation.status} tone="info" />
                </View>
              )}
            </Card>
          ))
        )}

        <Text style={{ fontSize: 20, fontWeight: "800", color: theme.text, marginTop: 10, marginBottom: 10 }}>
          Alerts
        </Text>
        {escalations.isLoading ? (
          <Loading />
        ) : escalations.isError ? (
          <ErrorBox message={(escalations.error as Error).message} />
        ) : (escalations.data || []).length === 0 ? (
          <Card>
            <Empty text="No alerts. Everything has been calm." />
          </Card>
        ) : (
          (escalations.data || []).map((e: any) => (
            <Card key={e.id}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: theme.text }}>
                  {String(e.triggerCategory).replace(/_/g, " ")}
                </Text>
                <Badge
                  label={e.status}
                  tone={e.status === "RESOLVED" ? "ok" : e.status === "ACKNOWLEDGED" ? "info" : "warn"}
                />
              </View>
              <Text style={{ fontSize: 15, color: theme.muted, marginTop: 4 }}>
                {new Date(e.createdAt).toLocaleString()}
              </Text>
              {e.resolutionDetails && (
                <Text style={{ fontSize: 15, color: theme.text, marginTop: 8, lineHeight: 21 }}>
                  Follow-up: {e.resolutionDetails}
                </Text>
              )}
            </Card>
          ))
        )}
      </Screen>
    </ScrollView>
  );
}
