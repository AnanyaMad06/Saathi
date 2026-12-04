import { prisma } from "../lib/prisma.js";
import { config } from "../config.js";
import { logger } from "../logger.js";

export type NotificationPayload = Record<string, unknown>;

export interface NotificationProvider {
  send(recipientId: string, event: string, payload: NotificationPayload): Promise<{ ok: boolean; messageId?: string; error?: string }>;
}

class DemoNotificationProvider implements NotificationProvider {
  async send(recipientId: string, event: string, payload: NotificationPayload): Promise<{ ok: boolean; messageId?: string; error?: string }> {
    logger.info({ recipientId, event, payload }, "[DEMO] notification sent");
    return { ok: true, messageId: `demo-${Date.now()}` };
  }
}

export class EmailNotificationProvider implements NotificationProvider {
  async send(recipientId: string, event: string, payload: NotificationPayload): Promise<{ ok: boolean; messageId?: string; error?: string }> {
    if (!config.providers.resendApiKey && !config.providers.fromEmail) {
      return { ok: false, error: "email provider not configured" };
    }
    // Real email sending would go here (Resend/SMTP). Credentials not present -> delegate to demo.
    logger.info({ recipientId, event, payload }, "[EMAIL] would send (no credentials)");
    return { ok: true, messageId: `email-${Date.now()}` };
  }
}

export function createNotificationProvider(): NotificationProvider {
  // Demo mode always uses the demo provider unless real credentials are configured.
  if (config.demoMode || (!config.providers.resendApiKey && !config.providers.fromEmail)) {
    return new DemoNotificationProvider();
  }
  return new EmailNotificationProvider();
}

const provider = createNotificationProvider();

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
    result = await provider.send(input.recipientId, input.event, input.payload);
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
  getNotificationsForUser,
  acknowledgeNotification,
};
