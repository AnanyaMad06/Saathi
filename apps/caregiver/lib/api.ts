import type {
  User,
  PatientSummary,
  Escalation,
  CheckInSession,
  LocationSnapshot,
  Schedule,
  DemoScenarioResult,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("saathi_token");
}

export function setSession(token: string, user: User): void {
  window.localStorage.setItem("saathi_token", token);
  window.localStorage.setItem("saathi_user", JSON.stringify(user));
}

export function clearSession(): void {
  window.localStorage.removeItem("saathi_token");
  window.localStorage.removeItem("saathi_user");
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("saathi_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  opts: { method?: string; body?: unknown; requireAuth?: boolean; token?: string } = {}
): Promise<T> {
  const { method = "GET", body, requireAuth = true, token: overrideToken } = opts;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (requireAuth) {
    const token = overrideToken || getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Cannot reach the Saathi server. Check your connection and try again."
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const e = data?.error || {};
    throw new ApiError(
      response.status,
      e.code || "ERROR",
      e.message || `Request failed (${response.status})`
    );
  }
  return data as T;
}

/* ---- Auth ---- */
export const login = (email: string, password: string) =>
  apiRequest<{ user: User; tokens: { accessToken: string; refreshToken: string } }>(
    "/api/v1/auth/login",
    { method: "POST", body: { email, password }, requireAuth: false }
  );

export const register = (email: string, password: string, name: string, role: string) =>
  apiRequest<{ user: User }>("/api/v1/auth/register", {
    method: "POST",
    body: { email, password, name, role },
    requireAuth: false,
  });

/* ---- Patients ---- */
export const listPatients = () =>
  apiRequest<{ patients: PatientSummary[] }>("/api/v1/patients").then((r) => r.patients);

export const getPatient = (id: string) =>
  apiRequest<{ patient: any }>(`/api/v1/patients/${id}`).then((r) => r.patient);

/* ---- Schedules ---- */
export const getSchedules = (patientId: string) =>
  apiRequest<{ schedules: Schedule[] }>(`/api/v1/patients/${patientId}/schedules`).then(
    (r) => r.schedules
  );

/* ---- Check-ins ---- */
export const getCheckIns = (patientId: string) =>
  apiRequest<{ sessions: CheckInSession[] }>(
    `/api/v1/checkins?patientId=${patientId}`
  ).then((r) => r.sessions);

/* ---- Escalations ---- */
export const getEscalations = () =>
  apiRequest<{ escalations: Escalation[] }>("/api/v1/escalations").then(
    (r) => r.escalations
  );

export const acknowledgeEscalation = (
  id: string,
  caregiverId: string,
  followUpNotes?: string
) =>
  apiRequest<{ escalation: Escalation }>(`/api/v1/escalations/${id}/acknowledge`, {
    method: "POST",
    body: { caregiverId, followUpNotes },
  });

export const resolveEscalation = (
  id: string,
  caregiverId: string,
  resolutionDetails: string
) =>
  apiRequest<{ escalation: Escalation }>(`/api/v1/escalations/${id}/resolve`, {
    method: "POST",
    body: { caregiverId, resolutionDetails },
  });

/* ---- Location ---- */
export const getLocation = (patientId: string) =>
  apiRequest<{ location: LocationSnapshot | null }>(
    `/api/v1/patients/${patientId}/location`
  ).then((r) => r.location);

/* ---- Notifications ---- */
export const testNotification = () =>
  apiRequest<{ notification: unknown }>("/api/v1/notifications/test", {
    method: "POST",
  });

/* ---- Demo ---- */
export const runDemoScenario = (scenario: string, patientId?: string, token?: string) =>
  apiRequest<DemoScenarioResult>("/api/v1/demo/scenario", {
    method: "POST",
    body: { scenario, patientId },
    token,
  });

/* ---- Patient web demo (separate token so caregiver session is not replaced) ---- */
export async function demoPatientLogin() {
  return apiRequest<{
    user: User;
    tokens: { accessToken: string; refreshToken: string };
  }>("/api/v1/auth/login", {
    method: "POST",
    body: { email: "meera@example.com", password: "Saathi@123" },
    requireAuth: false,
  });
}

export const patientRequest = <T>(path: string, token: string, opts: { method?: string; body?: unknown } = {}) =>
  apiRequest<T>(path, { ...opts, token });

export const patientCall = {
  createCheckIn: (token: string, patientId: string) =>
    patientRequest<{ session: { id: string; status: string } }>(
      "/api/v1/checkins",
      token,
      { method: "POST", body: { patientId, language: "mr" } }
    ),
  respond: (token: string, sessionId: string, transcript: string) =>
    patientRequest<{
      aiResponse: string;
      signals: unknown[];
      decision: { action: string };
      escalation?: { id: string; severity: string };
    }>("/api/v1/voice/respond", token, {
      method: "POST",
      body: { sessionId, transcript, language: "en" },
    }),
  shareLocation: (token: string, patientId: string) =>
    patientRequest<{ location: unknown }>("/api/v1/location", token, {
      method: "POST",
      body: {
        patientId,
        latitude: 19.076,
        longitude: 72.8777,
        accuracy: 10,
        consentContext: "web_demo",
        simulated: true,
      },
    }),
  checkIns: (token: string, patientId: string) =>
    patientRequest<{ sessions: unknown[] }>(
      `/api/v1/checkins?patientId=${patientId}`,
      token
    ),
  escalations: (token: string, patientId: string) =>
    patientRequest<{ escalations: unknown[] }>(
      `/api/v1/escalations?patientId=${patientId}`,
      token
    ),
  emergencyCall: (token: string, toPhone: string, message: string) =>
    patientRequest<{ ok: boolean; callSid?: string; status?: string; error?: string }>(
      "/api/v1/voice/emergency-call",
      token,
      { method: "POST", body: { toPhone, message } }
    ),
  callStatus: (token: string, callSid: string) =>
    patientRequest<{ ok: boolean; status?: string; error?: string }>(
      `/api/v1/voice/call-status/${encodeURIComponent(callSid)}`,
      token
    ),
};
