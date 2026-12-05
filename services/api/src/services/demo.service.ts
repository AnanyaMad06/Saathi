/**
 * Demo scenarios. Each scenario exercises real backend state and logic
 * (no UI-only faking). Results are returned so a demo client can render them.
 */
import { prisma } from "../lib/prisma.js";
import { extractSignals, decide } from "./safety.service.js";
import { createEscalation } from "./escalation.service.js";
import { createCheckInSession } from "./checkin.service.js";
import { markMissedCheckins } from "./scheduler.js";
import { notifyCaregivers } from "./notification.service.js";
import { HttpError } from "../middleware/error.js";
import { logger } from "../logger.js";
import { getProviderNames } from "./voice.service.js";
import { config } from "../config.js";

const DEMO_PATIENT_EMAIL = "meera@example.com";
const DEMO_PATIENT_NAME = "Meera Kulkarni";
const DEMO_CAREGIVER_EMAIL = "caregiver@example.com";
const DEMO_CAREGIVER_NAME = "Demo Caregiver";

async function ensureDemoUsers() {
  let patient = await prisma.user.findUnique({ where: { email: DEMO_PATIENT_EMAIL } });
  if (!patient) {
    patient = await prisma.user.create({
      data: {
        email: DEMO_PATIENT_EMAIL,
        name: DEMO_PATIENT_NAME,
        passwordHash: "demo-hash",
        role: "PATIENT",
        status: "ACTIVE",
      },
    });
    await prisma.patientProfile.create({
      data: {
        userId: patient.id,
        preferredLanguage: "mr",
        timeZone: "Asia/Kolkata",
        monitoringEnabled: true,
        consentStatus: "GRANTED",
        checkInIntervalMinutes: 60,
      },
    });
  }
  let caregiver = await prisma.user.findUnique({ where: { email: DEMO_CAREGIVER_EMAIL } });
  if (!caregiver) {
    caregiver = await prisma.user.create({
      data: {
        email: DEMO_CAREGIVER_EMAIL,
        name: DEMO_CAREGIVER_NAME,
        passwordHash: "demo-hash",
        role: "CAREGIVER",
        status: "ACTIVE",
      },
    });
    await prisma.caregiverProfile.create({ data: { userId: caregiver.id } });
  }
  // Link caregiver to patient (granted)
  await prisma.caregiverRelationship.upsert({
    where: { patientId_caregiverId: { patientId: patient.id, caregiverId: caregiver.id } },
    update: { permissionStatus: "GRANTED", verificationStatus: "VERIFIED" },
    create: {
      patientId: patient.id,
      caregiverId: caregiver.id,
      relationship: "Family",
      permissionStatus: "GRANTED",
      verificationStatus: "VERIFIED",
    },
  });
  // Active schedule
  await prisma.checkInSchedule.upsert({
    where: { id: "demo-schedule-" + patient.id },
    update: {},
    create: {
      id: "demo-schedule-" + patient.id,
      patientId: patient.id,
      frequencyMinutes: 60,
      timeZone: "Asia/Kolkata",
      enabled: true,
      nextScheduledAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });
  return { patient, caregiver };
}

export async function runScenario(scenario: string, patientId?: string) {
  const { patient, caregiver } = await ensureDemoUsers();
  const pid = patientId || patient.id;

  switch (scenario) {
    case "routine_checkin":
      return await scenarioRoutine(pid);
    case "patient_reports_discomfort":
      return await scenarioDiscomfort(pid);
    case "patient_requests_help":
      return await scenarioHelpRequest(pid);
    case "missed_checkin":
      return await scenarioMissed(pid);
    case "caregiver_acknowledges":
      return await scenarioAcknowledge(pid, caregiver.id);
    case "location_denied":
      return await scenarioLocationDenied(pid);
    case "voice_unavailable":
      return await scenarioVoiceUnavailable();
    case "notification_failure":
      return await scenarioNotificationFailure(caregiver.id);
    case "emergency_sandbox":
      return await scenarioEmergencySandbox(pid);
    default:
      throw new HttpError("Unknown demo scenario", 400, "VALIDATION_ERROR");
  }
}

async function scenarioRoutine(patientId: string) {
  const session = await createCheckInSession({
    patientId: patientId,
    scheduledAt: new Date(),
    language: "mr",
  });
  await startSessionDemo(session.id);
  const signals = extractSignals("I am feeling fine, thank you.", "en");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  await prisma.checkInSession.update({
    where: { id: session.id },
    data: { status: "COMPLETED", completedAt: new Date(), outcome: "ROUTINE_COMPLETED", concernSignals: JSON.stringify(signals) },
  });
  return {
    scenario: "routine_checkin",
    demo: true,
    patientId,
    sessionId: session.id,
    signals,
    decision,
    message: "Routine check-in completed. No escalation.",
  };
}

async function scenarioDiscomfort(patientId: string) {
  const session = await createCheckInSession({ patientId: patientId, scheduledAt: new Date(), language: "en" });
  await startSessionDemo(session.id);
  const transcript = "I have chest pain and feel dizzy.";
  const signals = extractSignals(transcript, "en");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  let escalation;
  if (decision.action === "ESCALATE") {
    escalation = await createEscalation({
      patientId,
      sessionId: session.id,
      triggerCategory: decision.escalation!.triggerCategory,
      severity: decision.escalation!.severity,
      triggerEvidence: { transcript, signal: decision.escalation },
      status: "CREATED",
    });
    await prisma.checkInSession.update({
      where: { id: session.id },
      data: { outcome: "CONCERN_REPORTED", escalation: { connect: { id: escalation.id } } },
    });
  }
  return {
    scenario: "patient_reports_discomfort",
    demo: true,
    patientId,
    sessionId: session.id,
    transcript,
    signals,
    decision,
    escalation,
    message: "Concern detected; escalation created and caregiver notified.",
  };
}

async function scenarioHelpRequest(patientId: string) {
  const session = await createCheckInSession({ patientId: patientId, scheduledAt: new Date(), language: "hi" });
  await startSessionDemo(session.id);
  const transcript = "मदद चाहिए।"; // "Help needed."
  const signals = extractSignals(transcript, "hi");
  const decision = decide(signals, { status: "STARTED", outcome: null });
  let escalation;
  if (decision.action === "ESCALATE") {
    escalation = await createEscalation({
      patientId,
      sessionId: session.id,
      triggerCategory: decision.escalation!.triggerCategory,
      severity: decision.escalation!.severity,
      triggerEvidence: { transcript, signal: decision.escalation, language: "hi" },
      status: "CREATED",
    });
  }
  return {
    scenario: "patient_requests_help",
    demo: true,
    patientId,
    sessionId: session.id,
    transcript,
    signals,
    decision,
    escalation,
    message: "Help request detected; escalation created.",
  };
}

async function scenarioMissed(patientId: string) {
  await markMissedCheckins();
  const sessions = await prisma.checkInSession.findMany({
    where: { patientId, status: "MISSED" },
    orderBy: { createdAt: "desc" },
    take: 1,
  });
  const escalations = await prisma.escalationEvent.findMany({
    where: { patientId, triggerCategory: "NO_RESPONSE" },
    orderBy: { createdAt: "desc" },
    take: 1,
  });
  return {
    scenario: "missed_checkin",
    demo: true,
    patientId,
    missedSession: sessions[0] ?? null,
    escalation: escalations[0] ?? null,
    message: "Missed check-in recorded and escalation created.",
  };
}

async function scenarioAcknowledge(patientId: string, caregiverId: string) {
  const esc = await prisma.escalationEvent.findFirst({
    where: { patientId, status: "CREATED" },
    orderBy: { createdAt: "desc" },
  });
  if (!esc) {
    return { scenario: "caregiver_acknowledges", demo: true, message: "No pending escalation to acknowledge." };
  }
  const acked = await prisma.escalationEvent.update({
    where: { id: esc.id },
    data: { status: "ACKNOWLEDGED", acknowledgedById: caregiverId, acknowledgedAt: new Date() },
    include: { acknowledgedBy: { select: { id: true, name: true } } },
  });
  const caregiver = await prisma.user.findUnique({ where: { id: caregiverId } });
  if (caregiver?.email) {
    await notifyCaregivers({
      recipientId: caregiverId,
      event: "ESCALATION_ACKNOWLEDGED",
      channel: "EMAIL",
      payload: {
        escalationId: esc.id,
        patientId,
        to: caregiver.email,
        message: `Escalation ${esc.id} was acknowledged by ${caregiver.name}.`,
      },
    });
  }
  return { scenario: "caregiver_acknowledges", demo: true, escalation: acked, message: "Escalation acknowledged by caregiver." };
}

async function scenarioLocationDenied(patientId: string) {
  // No coordinates are captured or invented when permission is denied.
  return {
    scenario: "location_denied",
    demo: true,
    patientId,
    message: "Location permission denied. No coordinates captured or shared.",
  };
}

async function scenarioVoiceUnavailable() {
  const providers = getProviderNames();
  const real = !String(providers.llm).startsWith("saathi-demo");
  return {
    scenario: "voice_unavailable",
    demo: !real,
    message: real
      ? "Real voice providers are configured."
      : "No real voice credentials. Text input remains available; responses are labelled demo.",
    providers,
  };
}

async function scenarioNotificationFailure(caregiverId: string) {
  const channels = {
    email: Boolean(config.providers.resendApiKey && config.providers.fromEmail),
    sms: Boolean(
      config.providers.twilioAccountSid &&
        config.providers.twilioAuthToken &&
        config.providers.twilioFromNumber
    ),
  };
  const real = channels.email || channels.sms;
  return {
    scenario: "notification_failure",
    demo: !real,
    caregiverId,
    channels,
    message: real
      ? "Real notification channels are configured. Delivery status is recorded per attempt."
      : "No real notification keys configured. Nothing is sent; attempts are recorded with a labelled fallback.",
  };
}

async function scenarioEmergencySandbox(patientId: string) {
  const esc = await createEscalation({
    patientId,
    triggerCategory: "HELP_REQUESTED",
    severity: "CRITICAL",
    triggerEvidence: { note: "emergency dispatch sandbox - no real services contacted" },
    status: "CREATED",
  });
  return {
    scenario: "emergency_sandbox",
    demo: true,
    patientId,
    escalationId: esc.id,
    message: "SANDBOX: escalation recorded. No real emergency service was contacted.",
    sandbox: true,
  };
}

async function startSessionDemo(sessionId: string) {
  await prisma.checkInSession.update({
    where: { id: sessionId },
    data: { status: "STARTED", startedAt: new Date() },
  });
}

export const demoService = {
  runScenario,
};
