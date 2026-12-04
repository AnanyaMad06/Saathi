/**
 * @saathi/shared - Shared types, schemas and constants.
 * Used by the backend API, caregiver dashboard and patient mobile app.
 */

/* ============================================================================
   Enums / discriminated types
   ========================================================================== */

export type UserRole = "PATIENT" | "CAREGIVER" | "ADMIN";

export type AccountStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export type ConsentStatus = "PENDING" | "GRANTED" | "REVOKED";

export type PermissionStatus = "PENDING" | "GRANTED" | "REVOKED";

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type CheckInSessionStatus =
  | "SCHEDULED"
  | "STARTED"
  | "COMPLETED"
  | "MISSED"
  | "CANCELLED";

export type CheckInOutcome =
  | "ROUTINE_COMPLETED"
  | "CONCERN_REPORTED"
  | "NO_RESPONSE"
  | "ESCALATED";

export type EscalationStatus =
  | "CREATED"
  | "NOTIFIED"
  | "ACKNOWLEDGED"
  | "RESOLVED"
  | "ESCALATED";

export type NotificationChannel = "EMAIL" | "SMS" | "PUSH";

export type NotificationStatus = "PENDING" | "SENT" | "FAILED" | "ACKNOWLEDGED";

export type TriggerCategory =
  | "HELP_REQUESTED"
  | "CONCERNING_SYMPTOM"
  | "CONFUSION"
  | "UNABLE_TO_COMPLETE"
  | "NO_RESPONSE"
  | "TRANSCRIPTION_UNCERTAIN"
  | "ROUTINE_COMPLETE";

export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type LanguageCode = "en" | "hi" | "mr";

export const SUPPORTED_LANGUAGES: LanguageCode[] = ["en", "hi", "mr"];

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  mr: "मराठी (Marathi)",
};

/* ============================================================================
   Safety engine signals (operational, NOT medical diagnoses)
   ========================================================================== */

export type SafetySignal =
  | { type: "PATIENT_REQUESTS_HELP"; severity: Severity; evidence?: string }
  | { type: "REPORTS_CONCERNING_SYMPTOM"; severity: Severity; evidence?: string }
  | { type: "CONFUSION_REPORTED"; severity: Severity; evidence?: string }
  | { type: "UNABLE_TO_COMPLETE_CHECKIN"; severity: Severity; evidence?: string }
  | { type: "NO_RESPONSE"; severity: Severity; evidence?: string }
  | { type: "TRANSCRIPTION_UNCERTAIN"; severity: Severity; evidence?: string }
  | { type: "ROUTINE_CHECKIN_COMPLETE"; severity: "LOW"; evidence?: string }
  | { type: "HUMAN_REVIEW_REQUIRED"; severity: Severity; evidence?: string };

export type SafetyEngineDecision = {
  action: "ROUTINE" | "RETRY" | "ESCALATE" | "HUMAN_REVIEW";
  escalation?: {
    triggerCategory: TriggerCategory;
    severity: Severity;
    evidence: string;
  };
  retryAfterMinutes?: number;
  reason: string;
};

/* ============================================================================
   Demo / seed data
   ========================================================================== */

export const DEMO_ACCOUNTS = {
  patient: {
    email: "meera@example.com",
    password: "Saathi@123",
    name: "Meera Kulkarni",
    role: "PATIENT" as UserRole,
    language: "mr" as LanguageCode,
  },
  caregiver: {
    email: "caregiver@example.com",
    password: "Saathi@123",
    name: "Demo Caregiver",
    role: "CAREGIVER" as UserRole,
  },
  admin: {
    email: "admin@example.com",
    password: "Saathi@123",
    name: "Saathi Admin",
    role: "ADMIN" as UserRole,
  },
} as const;

export const DEMO_PATIENT_NAME = "Meera Kulkarni";
export const DEMO_CAREGIVER_NAME = "Demo Caregiver";

/* ============================================================================
   Generic API envelopes
   ========================================================================== */

export type ApiError = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export type PaginatedMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export interface LocationCoordinate {
  latitude: number;
  longitude: number;
  accuracy?: number; // meters
  capturedAt: string; // ISO
  simulated?: boolean; // demo label
}
