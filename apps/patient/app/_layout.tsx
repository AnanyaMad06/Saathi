import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { View } from "react-native";
import { useAuth } from "@/store/auth";
import { Loading } from "@/components/ui";

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const { restore, restoring, ready } = useAuth();

  useEffect(() => {
    void restore();
  }, [restore]);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      {restoring || !ready ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Loading label="Opening Saathi…" />
        </View>
      ) : (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="checkin/[id]" />
        </Stack>
      )}
    </QueryClientProvider>
  );
}
