export interface User {
  id: string;
  email: string;
  name: string;
  role: "PATIENT" | "CAREGIVER" | "ADMIN";
}

export interface PatientSummary {
  relationshipId: string;
  relationship: string;
  verificationStatus: string;
  notificationPreferences: Record<string, unknown>;
  patient: {
    id: string;
    name: string;
    email: string;
    status: string;
    patientProfile?: {
      preferredLanguage: string;
      monitoringEnabled: boolean;
      consentStatus: string;
      checkInIntervalMinutes: number;
      timeZone: string;
    } | null;
  };
}

export interface Escalation {
  id: string;
  patientId: string;
  triggerCategory: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "CREATED" | "NOTIFIED" | "ACKNOWLEDGED" | "RESOLVED" | "ESCALATED";
  triggerEvidence: Record<string, unknown> | string;
  createdAt: string;
  acknowledgedAt?: string | null;
  resolutionDetails?: string | null;
  patient?: { id: string; name: string; email: string };
  acknowledgedBy?: { id: string; name: string } | null;
  session?: { id: string; status: string; language: string } | null;
}

export interface CheckInSession {
  id: string;
  patientId: string;
  scheduledAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  status: string;
  language: string;
  outcome?: string | null;
  concernSignals?: unknown[] | string;
  escalation?: {
    id: string;
    status: string;
    triggerCategory: string;
    severity: string;
    createdAt: string;
  } | null;
}

export interface LocationSnapshot {
  id: string;
  patientId: string;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  capturedAt: string;
  consentContext?: string | null;
  sharingStatus: string;
  simulated: boolean;
}

export interface Schedule {
  id: string;
  patientId: string;
  frequencyMinutes: number;
  preferredLocalTime?: string | null;
  timeZone: string;
  enabled: boolean;
  nextScheduledAt?: string | null;
}

export interface DemoScenarioResult {
  scenario: string;
  demo: boolean;
  message: string;
  [key: string]: unknown;
}
