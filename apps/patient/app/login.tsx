import { useState } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  ScrollView,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { BigButton, Card, ErrorBox, Screen } from "@/components/ui";
import { useAuth } from "@/store/auth";
import { theme } from "@/constants/theme";
import * as api from "@/services/api";

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ language?: string }>();
  const { signIn } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("meera@example.com");
  const [password, setPassword] = useState("Saathi@123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      if (mode === "register") {
        await api.register(email, password, name || "New Patient");
      }
      await signIn(email, password);
      router.replace("/(tabs)/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function demoLogin() {
    setError("");
    setBusy(true);
    try {
      await signIn("meera@example.com", "Saathi@123");
      router.replace("/(tabs)/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <Screen title={mode === "login" ? "Welcome back" : "Create your account"}>
          <Text style={{ fontSize: 17, color: theme.muted, marginBottom: 20 }}>
            {mode === "login"
              ? "Sign in to see your check-ins and caregivers."
              : "Set up your Saathi monitoring profile."}
          </Text>

          {error ? <ErrorBox message={error} /> : null}

          <Card>
            {mode === "register" && (
              <Field label="Your name" value={name} onChange={setName} placeholder="Full name" />
            )}
            <Field
              label="Email"
              value={email}
              onChange={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label="Password"
              value={password}
              onChange={setPassword}
              placeholder="Password"
              secure
            />
            <Text style={{ fontSize: 14, color: theme.muted, marginBottom: 14 }}>
              Language: {params.language || "mr"} · You can change this later in Settings.
            </Text>
            <BigButton
              label={busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
              onPress={submit}
              disabled={busy}
            />
          </Card>

          <BigButton
            label="Use demo patient account"
            tone="outline"
            onPress={demoLogin}
            disabled={busy}
          />

          <Text
            onPress={() => setMode(mode === "login" ? "register" : "login")}
            style={{ textAlign: "center", color: theme.primary, fontSize: 17, fontWeight: "700", marginTop: 8 }}
          >
            {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
          </Text>
        </Screen>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  secure,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  secure?: boolean;
  keyboardType?: "email-address" | "default";
  autoCapitalize?: "none" | "sentences";
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 16, fontWeight: "700", color: theme.text, marginBottom: 6 }}>
        {label}
      </Text>
      <TextInput
        style={{
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: 12,
          padding: 14,
          fontSize: 17,
          backgroundColor: theme.surface,
          color: theme.text,
        }}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}
