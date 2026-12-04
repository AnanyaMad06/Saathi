/**
 * @saathi/shared - Shared Zod validation schemas.
 * Used by the backend API (server-side validation) and, where useful,
 * the caregiver dashboard / patient app (client-side validation).
 */
import { z } from "zod";

export const LanguageSchema = z.enum(["en", "hi", "mr"]);

export const RoleSchema = z.enum(["PATIENT", "CAREGIVER", "ADMIN"]);

export const emailSchema = z.string().email("Invalid email address");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128);

export const nameSchema = z.string().min(1, "Name is required").max(100);

/* ---- Auth ---- */

export const RegisterSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  role: RoleSchema.default("PATIENT"),
});

export const LoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

/* ---- Patient profile ---- */

export const PatientProfileSchema = z.object({
  preferredLanguage: LanguageSchema.default("en"),
  timeZone: z.string().default("Asia/Kolkata"),
  checkInIntervalMinutes: z
    .number()
    .int()
    .min(15)
    .max(10080)
    .default(60),
  monitoringEnabled: z.boolean().default(true),
});

/* ---- Check-in schedule ---- */

export const CheckInScheduleSchema = z.object({
  patientId: z.string().cuid(),
  frequencyMinutes: z
    .number()
    .int()
    .min(15)
    .max(10080)
    .default(60),
  preferredLocalTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Use HH:MM")
    .optional(),
  timeZone: z.string().default("Asia/Kolkata"),
  enabled: z.boolean().default(true),
});

/* ---- Voice / conversation ---- */

export const VoiceTranscribeSchema = z.object({
  sessionId: z.string().cuid(),
  language: LanguageSchema.default("en"),
  // base64-encoded audio blob (demo / fallback)
  audioBase64: z.string().optional(),
  text: z.string().optional(),
});

export const VoiceRespondSchema = z.object({
  sessionId: z.string().cuid(),
  transcript: z.string().min(1, "Transcript is required"),
  language: LanguageSchema.default("en"),
});

export const VoiceSynthesizeSchema = z.object({
  text: z.string().min(1),
  language: LanguageSchema.default("en"),
});

/* ---- Location ---- */

export const LocationSnapshotSchema = z.object({
  patientId: z.string().cuid(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().positive().optional(),
  consentContext: z.string().optional(),
  simulated: z.boolean().default(false),
});

/* ---- Escalation ---- */

export const EscalationAcknowledgeSchema = z.object({
  escalationId: z.string().cuid(),
  caregiverId: z.string().cuid(),
  followUpNotes: z.string().optional(),
});

export const EscalationResolveSchema = z.object({
  escalationId: z.string().cuid(),
  caregiverId: z.string().cuid(),
  resolutionDetails: z.string().min(1, "Resolution details are required"),
});

/* ---- Demo scenario ---- */

export const DemoScenarioSchema = z.object({
  scenario: z.enum([
    "routine_checkin",
    "patient_reports_discomfort",
    "patient_requests_help",
    "missed_checkin",
    "caregiver_acknowledges",
    "location_denied",
    "voice_unavailable",
    "notification_failure",
    "emergency_sandbox",
  ]),
  patientId: z.string().cuid().optional(),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type PatientProfileInput = z.infer<typeof PatientProfileSchema>;
export type CheckInScheduleInput = z.infer<typeof CheckInScheduleSchema>;
export type VoiceTranscribeInput = z.infer<typeof VoiceTranscribeSchema>;
export type VoiceRespondInput = z.infer<typeof VoiceRespondSchema>;
export type VoiceSynthesizeInput = z.infer<typeof VoiceSynthesizeSchema>;
export type LocationSnapshotInput = z.infer<typeof LocationSnapshotSchema>;
export type EscalationAcknowledgeInput = z.infer<
  typeof EscalationAcknowledgeSchema
>;
export type EscalationResolveInput = z.infer<typeof EscalationResolveSchema>;
export type DemoScenarioInput = z.infer<typeof DemoScenarioSchema>;
