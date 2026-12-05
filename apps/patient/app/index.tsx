import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { BigButton, Screen } from "@/components/ui";
import { useAuth } from "@/store/auth";
import { LANGUAGES, theme, type LanguageCode } from "@/constants/theme";

export default function WelcomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [language, setLanguage] = useState<LanguageCode>("mr");

  useEffect(() => {
    if (user) router.replace("/(tabs)/home");
  }, [user, router]);

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <Screen>
        <View style={{ alignItems: "center", marginTop: 20, marginBottom: 24 }}>
          <View
            style={{
              width: 84,
              height: 84,
              borderRadius: 22,
              backgroundColor: theme.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontSize: 38, fontWeight: "800" }}>स</Text>
          </View>
          <Text style={{ fontSize: 34, fontWeight: "800", color: theme.text, marginTop: 14 }}>
            Saathi
          </Text>
          <Text style={{ fontSize: 17, color: theme.muted, textAlign: "center", marginTop: 4 }}>
            Your caring companion for daily wellness check-ins.
          </Text>
        </View>

        <View
          style={{
            backgroundColor: theme.primarySoft,
            borderRadius: 16,
            padding: 18,
            marginBottom: 18,
          }}
        >
          <Text style={{ fontSize: 20, fontWeight: "800", color: theme.primaryDark }}>
            How Saathi helps
          </Text>
          <Text style={{ fontSize: 17, color: theme.text, lineHeight: 26, marginTop: 8 }}>
            • Saathi reminds you to do a gentle check-in.{"\n"}
            • You can speak or type in your language.{"\n"}
            • If you need help, a trusted caregiver is notified.{"\n"}
            • You are always in control and can pause anytime.
          </Text>
        </View>

        <Text style={{ fontSize: 19, fontWeight: "800", color: theme.text, marginBottom: 10 }}>
          Choose your language
        </Text>
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 18 }}>
          {LANGUAGES.map((l) => (
            <LanguageChip
              key={l.code}
              label={l.native}
              active={language === l.code}
              onPress={() => setLanguage(l.code)}
            />
          ))}
        </View>

        <BigButton
          label="Get started"
          onPress={() => router.push({ pathname: "/login", params: { language } })}
          accessibilityLabel="Get started with Saathi"
        />

        <Text style={{ fontSize: 15, color: theme.muted, textAlign: "center", lineHeight: 22, marginTop: 8 }}>
          By continuing you agree to monitored check-ins and caregiver notifications.{" "}
          Location sharing is optional and asked for separately.
        </Text>

        <View style={{ marginTop: 18, alignItems: "center" }}>
          <Text style={{ fontSize: 12, color: theme.muted }}>
            Demo mode · Fictional data · Not a medical device
          </Text>
        </View>
      </Screen>
    </ScrollView>
  );
}

function LanguageChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <View
      style={{
        flex: 1,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: active ? theme.primary : theme.border,
        backgroundColor: active ? theme.primarySoft : theme.surface,
        paddingVertical: 12,
        alignItems: "center",
      }}
    >
      <Text
        onPress={onPress}
        accessibilityRole="button"
        style={{
          fontSize: 17,
          fontWeight: "700",
          color: active ? theme.primaryDark : theme.text,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
