/**
 * Persistent, database-backed scheduler for proactive wellness check-ins.
 *
 * Does not rely on any client process staying alive. In development it runs
 * an in-process loop; in production it can be triggered by a cron job hitting
 * POST /api/v1/scheduler/run (protected) or a hosted worker.
 */
import { prisma } from "../lib/prisma.js";
import { findDueSchedules, advanceSchedule, computeNextDue } from "./schedule.service.js";
import { createCheckInSession } from "./checkin.service.js";
import { notifyCaregivers } from "./notification.service.js";
import { logger } from "../logger.js";

let timer: NodeJS.Timeout | null = null;
let running = false;

const RUN_INTERVAL_MS = 60 * 1000; // check every minute

export function startScheduler(intervalMs = RUN_INTERVAL_MS): void {
  if (timer) return;
  logger.info({ intervalMs }, "scheduler started");
  // Run once immediately, then on interval
  void runDueCheckins();
  timer = setInterval(() => {
    void runDueCheckins();
  }, intervalMs);
}

export function stopScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
    logger.info("scheduler stopped");
  }
}

/** Process all due schedules: create a session (idempotent) and notify the patient. */
export async function runDueCheckins(): Promise<{ processed: number; created: number }> {
  if (running) {
    logger.debug("scheduler already running, skipping");
    return { processed: 0, created: 0 };
  }
  running = true;
  let created = 0;
  let processed = 0;
  try {
    const due = await findDueSchedules();
    processed = due.length;
    for (const schedule of due) {
      try {
        const createdSession = await createCheckInSessionForSchedule(schedule);
        if (createdSession) created++;
        await advanceSchedule(schedule);
      } catch (err) {
        logger.error({ scheduleId: schedule.id, err }, "failed to process due schedule");
      }
    }
    return { processed, created };
  } finally {
    running = false;
  }
}

/**
 * Mark sessions as MISSED when they are well past their scheduled time and
 * were never started. Idempotent.
 */
export async function markMissedCheckins(): Promise<number> {
  const overdueThreshold = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2h overdue
  const sessions = await prisma.checkInSession.findMany({
    where: {
      status: "SCHEDULED",
      scheduledAt: { lt: overdueThreshold },
    },
  });
  let count = 0;
  for (const s of sessions) {
    await prisma.checkInSession.update({
      where: { id: s.id },
      data: { status: "MISSED", outcome: "NO_RESPONSE" as any },
    });
    // Create escalation for missed check-in
    try {
      const { createEscalation } = await import("./escalation.service.js");
      await createEscalation({
        patientId: s.patientId,
        sessionId: s.id,
        triggerCategory: "NO_RESPONSE",
        severity: "MEDIUM",
        triggerEvidence: { reason: "missed check-in", scheduledAt: s.scheduledAt },
        status: "CREATED",
      });
    } catch (err) {
      logger.error({ sessionId: s.id, err }, "missed check-in escalation failed");
    }
    count++;
  }
  if (count) logger.info({ count }, "marked check-ins missed");
  return count;
}

async function createCheckInSessionForSchedule(schedule: any) {
  // Idempotency: don't create a new session if there's already an active one
  // for this schedule that hasn't been completed or missed.
  const existing = await prisma.checkInSession.findFirst({
    where: {
      scheduleId: schedule.id,
      status: { in: ["SCHEDULED", "STARTED"] },
    },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    return null;
  }

  const session = await createCheckInSession({
    patientId: schedule.patientId,
    scheduleId: schedule.id,
    scheduledAt: schedule.nextScheduledAt ?? new Date(),
    language: schedule.patient?.preferredLanguage ?? "en",
  });

  // Dispatch push notification to the patient (demo provider)
  await notifyCaregivers({
    recipientId: schedule.patientId,
    event: "CHECKIN_DUE",
    channel: "PUSH",
    payload: {
      sessionId: session.id,
      patientId: schedule.patientId,
      scheduledAt: session.scheduledAt,
      message: "Your wellness check-in is due. Tap to begin.",
    },
  });

  logger.info({ sessionId: session.id, scheduleId: schedule.id }, "check-in session created");
  return session;
}

export { RUN_INTERVAL_MS };
