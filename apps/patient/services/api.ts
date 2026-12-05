import * as SecureStore from "expo-secure-store";

const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:3001";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync("saathi_token");
  } catch {
    return null;
  }
}

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync("saathi_token", token);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync("saathi_token");
}

export async function apiRequest<T>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const { method = "GET", body, auth = true } = opts;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Cannot reach the Saathi server. Check your connection."
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const e = data?.error || {};
    throw new ApiError(response.status, e.code || "ERROR", e.message || "Request failed");
  }
  return data as T;
}

/* Auth */
export const login = (email: string, password: string) =>
  apiRequest<{
    user: { id: string; name: string; email: string; role: string };
    tokens: { accessToken: string; refreshToken: string };
  }>("/api/v1/auth/login", { method: "POST", body: { email, password }, auth: false });

export const register = (email: string, password: string, name: string) =>
  apiRequest<{ user: { id: string; name: string } }>("/api/v1/auth/register", {
    method: "POST",
    body: { email, password, name, role: "PATIENT" },
    auth: false,
  });

export const getMe = () => apiRequest<{ user: any }>("/api/v1/auth/me");

/* Patient */
export const getPatient = (id: string) =>
  apiRequest<{ patient: any }>(`/api/v1/patients/${id}`).then((r) => r.patient);

export const updatePatient = (id: string, data: Record<string, unknown>) =>
  apiRequest<{ profile: any }>(`/api/v1/patients/${id}`, { method: "PATCH", body: data });

export const getSchedules = (id: string) =>
  apiRequest<{ schedules: any[] }>(`/api/v1/patients/${id}/schedules`).then(
    (r) => r.schedules
  );

export const createSchedule = (id: string, data: Record<string, unknown>) =>
  apiRequest<{ schedule: any }>(`/api/v1/patients/${id}/schedules`, {
    method: "POST",
    body: data,
  });

/* Check-ins */
export const createCheckIn = (patientId: string, language: string) =>
  apiRequest<{ session: any }>("/api/v1/checkins", {
    method: "POST",
    body: { patientId, language },
  });

export const getCheckIns = (patientId: string) =>
  apiRequest<{ sessions: any[] }>(`/api/v1/checkins?patientId=${patientId}`).then(
    (r) => r.sessions
  );

export const getCheckIn = (id: string) =>
  apiRequest<{ session: any }>(`/api/v1/checkins/${id}`).then((r) => r.session);

export const completeCheckIn = (id: string, outcome: string) =>
  apiRequest<{ session: any }>(`/api/v1/checkins/${id}/complete`, {
    method: "POST",
    body: { outcome },
  });

/* Voice */
export const transcribe = (sessionId: string, language: string, text: string) =>
  apiRequest<{ text: string; confidence: number }>("/api/v1/voice/transcribe", {
    method: "POST",
    body: { sessionId, language, text },
  });

export const respond = (
  sessionId: string,
  transcript: string,
  language: string
) =>
  apiRequest<{
    transcript: string;
    aiResponse: string;
    audioBase64: string;
    format: string;
    signals: any[];
    decision: any;
    escalation?: any;
    demo: boolean;
  }>("/api/v1/voice/respond", {
    method: "POST",
    body: { sessionId, transcript, language },
  });

export const synthesize = (text: string, language: string) =>
  apiRequest<{ audioBase64: string; format: string }>("/api/v1/voice/synthesize", {
    method: "POST",
    body: { text, language },
  });

/* Location */
export const shareLocation = (data: {
  patientId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  consentContext?: string;
  simulated?: boolean;
}) =>
  apiRequest<{ location: any }>("/api/v1/location", { method: "POST", body: data });

/* Escalations */
export const getEscalations = (patientId: string) =>
  apiRequest<{ escalations: any[] }>(`/api/v1/escalations?patientId=${patientId}`).then(
    (r) => r.escalations
  );

/* Caregivers */
export const addCaregiver = (patientId: string, email: string, relationship: string) =>
  apiRequest<{ relationship: any }>(`/api/v1/patients/${patientId}/caregivers`, {
    method: "POST",
    body: { email, relationship },
  });

export const revokeCaregiver = (patientId: string, relationshipId: string) =>
  apiRequest<{ ok: boolean }>(
    `/api/v1/patients/${patientId}/caregivers/${relationshipId}`,
    { method: "DELETE" }
  );

/* Demo */
export const runDemoScenario = (scenario: string, patientId?: string) =>
  apiRequest<{ message: string; scenario: string }>("/api/v1/demo/scenario", {
    method: "POST",
    body: { scenario, patientId },
  });
