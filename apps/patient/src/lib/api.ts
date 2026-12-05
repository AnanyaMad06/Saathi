import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000/api/v1";

const TOKEN_KEY = "saathi_patient_token";

export async function getToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof window !== "undefined"
      ? window.localStorage.getItem(TOKEN_KEY)
      : null;
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body.error || body.message || `Request failed (${res.status})`
    );
  }

  return res.json();
}

export const patientApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: any }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ user: any }>("/me"),
  getPatients: () => request<{ patients: any[] }>("/patients"),
  getCheckins: (patientId?: string) =>
    request<{ checkins: any[] }>(
      patientId ? `/checkins?patientId=${patientId}` : "/checkins"
    ),
  startCheckin: (patientId: string, language: string) =>
    request<{ checkin: any }>("/checkins", {
      method: "POST",
      body: JSON.stringify({ patientId, language }),
    }),
  completeCheckin: (id: string, outcome?: string) =>
    request<{ checkin: any }>(`/checkins/${id}/complete`, {
      method: "POST",
      body: JSON.stringify({ outcome }),
    }),
  voiceRespond: (
    sessionId: string,
    transcript: string,
    language: string
  ) =>
    request<{
      reply: string;
      signals: string[];
      escalationCreated?: boolean;
      simulated?: boolean;
    }>("/voice/respond", {
      method: "POST",
      body: JSON.stringify({ sessionId, transcript, language }),
    }),
  createEscalation: (
    patientId: string,
    triggerCategory: string,
    severity: string,
    triggerEvidence: string
  ) =>
    request<{ escalation: any }>("/escalations", {
      method: "POST",
      body: JSON.stringify({
        patientId,
        triggerCategory,
        severity,
        triggerEvidence,
      }),
    }),
  uploadLocation: (
    patientId: string,
    latitude: number,
    longitude: number,
    accuracyMeters?: number,
    isSimulated = false
  ) =>
    request<{ location: any }>("/location", {
      method: "POST",
      body: JSON.stringify({
        patientId,
        latitude,
        longitude,
        accuracyMeters,
        consentContext: "ESCALATION",
        isSimulated,
      }),
    }),
};
