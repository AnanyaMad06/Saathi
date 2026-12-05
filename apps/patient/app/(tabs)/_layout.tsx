import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";

const tabs = [
  { name: "home", title: "Home", icon: "home" as const },
  { name: "checkin", title: "Check-in", icon: "mic" as const },
  { name: "history", title: "History", icon: "time" as const },
  { name: "settings", title: "Settings", icon: "settings" as const },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: { height: 64, paddingBottom: 6, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "700" },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={t.icon} size={size + 2} color={color} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
