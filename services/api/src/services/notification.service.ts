import { prisma } from "../lib/prisma.js";
import { config } from "../config.js";
import { logger } from "../logger.js";
import {
  ResendEmailProvider,
  TwilioSMSProvider,
} from "../providers/notification/real.js";

export type NotificationPayload = Record<string, unknown>;

export interface NotificationProvider {
  send(recipientId: string, event: string, payload: NotificationPayload): Promise<{ ok: boolean; messageId?: string; error?: string }>;
}

/** Labelled local fallback. Used ONLY when DEMO_MODE=true and no keys are set. */
class DemoNotificationProvider implements NotificationProvider {
  async send(recipientId: string, event: string, payload: NotificationPayload) {
    logger.warn({ recipientId, event }, "[DEMO] notification recorded (nothing sent)");
    return { ok: true, messageId: `demo-${Date.now()}` };
  }
}

const emailProvider = new ResendEmailProvider();
const smsProvider = new TwilioSMSProvider();
const demoProvider = new DemoNotificationProvider();

function resolveProvider(channel: string): NotificationProvider {
  if (channel === "EMAIL") {
    return config.providers.resendApiKey && config.providers.fromEmail
      ? emailProvider
      : fallback();
  }
  if (channel === "SMS") {
    return config.providers.twilioAccountSid &&
      config.providers.twilioAuthToken &&
      config.providers.twilioFromNumber
      ? smsProvider
      : fallback();
  }
  return fallback();
}

function fallback(): NotificationProvider {
  if (config.demoMode) return demoProvider;
  return {
    async send() {
      return { ok: false, error: "Notification provider is not configured" };
    },
  };
}

export function createNotificationProvider(): NotificationProvider {
  return resolveProvider("EMAIL");
}

export async function notifyCaregivers(input: {
  recipientId: string;
  event: string;
  channel: string;
  payload: NotificationPayload;
}) {
  const record = await prisma.notification.create({
    data: {
      recipientId: input.recipientId,
      event: input.event,
      channel: input.channel as any,
      status: "PENDING",
      payload: JSON.stringify(input.payload),
    },
  });

  let result: { ok: boolean; messageId?: string; error?: string };
  try {
    result = await resolveProvider(input.channel).send(
      input.recipientId,
      input.event,
      input.payload
    );
  } catch (err) {
    result = { ok: false, error: String(err) };
  }

  await prisma.notification.update({
    where: { id: record.id },
    data: {
      status: result.ok ? "SENT" : "FAILED",
      sentAt: result.ok ? new Date() : null,
      payload: JSON.stringify({ ...input.payload, providerResult: result }),
    },
  });

  if (!result.ok) {
    logger.error({ notificationId: record.id, error: result.error }, "notification delivery failed");
  }
  return record;
}

/**
 * Real escalation delivery: notify every authorised caregiver by every
 * configured channel (email and SMS), including their last known location
 * when the patient has authorised sharing.
 */
export async function notifyLinkedCaregivers(escalation: {
  id: string;
  patientId: string;
  patientName?: string;
  triggerCategory: string;
  severity: string;
  createdAt?: Date;
}) {
  const links = await prisma.caregiverRelationship.findMany({
    where: { patientId: escalation.patientId, permissionStatus: "GRANTED" },
    include: { caregiver: { select: { id: true, name: true, email: true, phone: true } } },
  });

  const location = await prisma.locationSnapshot.findFirst({
    where: { patientId: escalation.patientId, sharingStatus: "authorized" },
    orderBy: { capturedAt: "desc" },
  });

  const dashboardUrl =
    process.env.FRONTEND_URL || config.frontendUrl || "http://localhost:3000";
  const locationText = location
    ? ` Last authorised location: ${Number(location.latitude).toFixed(5)}, ${Number(location.longitude).toFixed(5)} captured ${location.capturedAt.toISOString()}${location.simulated ? " (DEMO LOCATION)" : ""}.`
    : " No location has been shared.";

  const message =
    `${escalation.patientName || "A patient"} - ${String(escalation.triggerCategory).replace(/_/g, " ")} ` +
    `(${escalation.severity}). Created ${(escalation.createdAt || new Date()).toISOString()}.` +
    locationText +
    " This is an operational alert, not a medical diagnosis. Call emergency services if it is a real emergency.";

  const results = [];
  for (const link of links) {
    const base = {
      escalationId: escalation.id,
      patientId: escalation.patientId,
      patientName: escalation.patientName,
      triggerCategory: escalation.triggerCategory,
      severity: escalation.severity,
      createdAt: escalation.createdAt,
      dashboardUrl,
      message,
    };
    if (link.caregiver.email) {
      results.push(
        await notifyCaregivers({
          recipientId: link.caregiver.id,
          event: "ESCALATION_CREATED",
          channel: "EMAIL",
          payload: { ...base, to: link.caregiver.email },
        })
      );
    }
    if (link.caregiver.phone) {
      results.push(
        await notifyCaregivers({
          recipientId: link.caregiver.id,
          event: "ESCALATION_CREATED",
          channel: "SMS",
          payload: { ...base, to: link.caregiver.phone },
        })
      );
    }
  }
  return results;
}

export async function getNotificationsForUser(userId: string) {
  return prisma.notification.findMany({
    where: { recipientId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function acknowledgeNotification(notificationId: string, userId: string) {
  return prisma.notification.update({
    where: { id: notificationId },
    data: { status: "ACKNOWLEDGED", acknowledgedAt: new Date() },
  });
}

export const notificationService = {
  notifyCaregivers,
  notifyLinkedCaregivers,
  getNotificationsForUser,
  acknowledgeNotification,
};
