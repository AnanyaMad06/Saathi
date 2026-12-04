/**
 * @saathi/shared - Shared Zod validation schemas.
 * Used by the backend API (server-side validation) and, where useful,
 * the caregiver dashboard / patient app (client-side validation).
 */
import { z } from "zod";
export declare const LanguageSchema: z.ZodEnum<["en", "hi", "mr"]>;
export declare const RoleSchema: z.ZodEnum<["PATIENT", "CAREGIVER", "ADMIN"]>;
export declare const emailSchema: z.ZodString;
export declare const passwordSchema: z.ZodString;
export declare const nameSchema: z.ZodString;
export declare const RegisterSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    name: z.ZodString;
    role: z.ZodDefault<z.ZodEnum<["PATIENT", "CAREGIVER", "ADMIN"]>>;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    name: string;
    role: "PATIENT" | "CAREGIVER" | "ADMIN";
}, {
    email: string;
    password: string;
    name: string;
    role?: "PATIENT" | "CAREGIVER" | "ADMIN" | undefined;
}>;
export declare const LoginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export declare const PatientProfileSchema: z.ZodObject<{
    preferredLanguage: z.ZodDefault<z.ZodEnum<["en", "hi", "mr"]>>;
    timeZone: z.ZodDefault<z.ZodString>;
    checkInIntervalMinutes: z.ZodDefault<z.ZodNumber>;
    monitoringEnabled: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    preferredLanguage: "en" | "hi" | "mr";
    timeZone: string;
    checkInIntervalMinutes: number;
    monitoringEnabled: boolean;
}, {
    preferredLanguage?: "en" | "hi" | "mr" | undefined;
    timeZone?: string | undefined;
    checkInIntervalMinutes?: number | undefined;
    monitoringEnabled?: boolean | undefined;
}>;
export declare const CheckInScheduleSchema: z.ZodObject<{
    patientId: z.ZodString;
    frequencyMinutes: z.ZodDefault<z.ZodNumber>;
    preferredLocalTime: z.ZodOptional<z.ZodString>;
    timeZone: z.ZodDefault<z.ZodString>;
    enabled: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    timeZone: string;
    patientId: string;
    frequencyMinutes: number;
    enabled: boolean;
    preferredLocalTime?: string | undefined;
}, {
    patientId: string;
    timeZone?: string | undefined;
    frequencyMinutes?: number | undefined;
    preferredLocalTime?: string | undefined;
    enabled?: boolean | undefined;
}>;
export declare const VoiceTranscribeSchema: z.ZodObject<{
    sessionId: z.ZodString;
    language: z.ZodDefault<z.ZodEnum<["en", "hi", "mr"]>>;
    audioBase64: z.ZodOptional<z.ZodString>;
    text: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    sessionId: string;
    language: "en" | "hi" | "mr";
    audioBase64?: string | undefined;
    text?: string | undefined;
}, {
    sessionId: string;
    language?: "en" | "hi" | "mr" | undefined;
    audioBase64?: string | undefined;
    text?: string | undefined;
}>;
export declare const VoiceRespondSchema: z.ZodObject<{
    sessionId: z.ZodString;
    transcript: z.ZodString;
    language: z.ZodDefault<z.ZodEnum<["en", "hi", "mr"]>>;
}, "strip", z.ZodTypeAny, {
    sessionId: string;
    language: "en" | "hi" | "mr";
    transcript: string;
}, {
    sessionId: string;
    transcript: string;
    language?: "en" | "hi" | "mr" | undefined;
}>;
export declare const VoiceSynthesizeSchema: z.ZodObject<{
    text: z.ZodString;
    language: z.ZodDefault<z.ZodEnum<["en", "hi", "mr"]>>;
}, "strip", z.ZodTypeAny, {
    language: "en" | "hi" | "mr";
    text: string;
}, {
    text: string;
    language?: "en" | "hi" | "mr" | undefined;
}>;
export declare const LocationSnapshotSchema: z.ZodObject<{
    patientId: z.ZodString;
    latitude: z.ZodNumber;
    longitude: z.ZodNumber;
    accuracy: z.ZodOptional<z.ZodNumber>;
    consentContext: z.ZodOptional<z.ZodString>;
    simulated: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    patientId: string;
    latitude: number;
    longitude: number;
    simulated: boolean;
    accuracy?: number | undefined;
    consentContext?: string | undefined;
}, {
    patientId: string;
    latitude: number;
    longitude: number;
    accuracy?: number | undefined;
    consentContext?: string | undefined;
    simulated?: boolean | undefined;
}>;
export declare const EscalationAcknowledgeSchema: z.ZodObject<{
    escalationId: z.ZodString;
    caregiverId: z.ZodString;
    followUpNotes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    escalationId: string;
    caregiverId: string;
    followUpNotes?: string | undefined;
}, {
    escalationId: string;
    caregiverId: string;
    followUpNotes?: string | undefined;
}>;
export declare const EscalationResolveSchema: z.ZodObject<{
    escalationId: z.ZodString;
    caregiverId: z.ZodString;
    resolutionDetails: z.ZodString;
}, "strip", z.ZodTypeAny, {
    escalationId: string;
    caregiverId: string;
    resolutionDetails: string;
}, {
    escalationId: string;
    caregiverId: string;
    resolutionDetails: string;
}>;
export declare const DemoScenarioSchema: z.ZodObject<{
    scenario: z.ZodEnum<["routine_checkin", "patient_reports_discomfort", "patient_requests_help", "missed_checkin", "caregiver_acknowledges", "location_denied", "voice_unavailable", "notification_failure", "emergency_sandbox"]>;
    patientId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    scenario: "routine_checkin" | "patient_reports_discomfort" | "patient_requests_help" | "missed_checkin" | "caregiver_acknowledges" | "location_denied" | "voice_unavailable" | "notification_failure" | "emergency_sandbox";
    patientId?: string | undefined;
}, {
    scenario: "routine_checkin" | "patient_reports_discomfort" | "patient_requests_help" | "missed_checkin" | "caregiver_acknowledges" | "location_denied" | "voice_unavailable" | "notification_failure" | "emergency_sandbox";
    patientId?: string | undefined;
}>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type PatientProfileInput = z.infer<typeof PatientProfileSchema>;
export type CheckInScheduleInput = z.infer<typeof CheckInScheduleSchema>;
export type VoiceTranscribeInput = z.infer<typeof VoiceTranscribeSchema>;
export type VoiceRespondInput = z.infer<typeof VoiceRespondSchema>;
export type VoiceSynthesizeInput = z.infer<typeof VoiceSynthesizeSchema>;
export type LocationSnapshotInput = z.infer<typeof LocationSnapshotSchema>;
export type EscalationAcknowledgeInput = z.infer<typeof EscalationAcknowledgeSchema>;
export type EscalationResolveInput = z.infer<typeof EscalationResolveSchema>;
export type DemoScenarioInput = z.infer<typeof DemoScenarioSchema>;
//# sourceMappingURL=index.d.ts.map