import { prisma } from "../lib/prisma.js";
import { HttpError } from "../middleware/error.js";

export async function createSchedule(patientId: string, data: {
  frequencyMinutes: number;
  preferredLocalTime?: string;
  timeZone: string;
  enabled: boolean;
}) {
  // Deactivate existing schedules for this patient (keep one active schedule)
  await prisma.checkInSchedule.updateMany({
    where: { patientId },
    data: { enabled: false },
  });
  const schedule = await prisma.checkInSchedule.create({
    data: {
      patientId,
      frequencyMinutes: data.frequencyMinutes,
      preferredLocalTime: data.preferredLocalTime,
      timeZone: data.timeZone,
      enabled: data.enabled,
      nextScheduledAt: data.enabled ? computeNextDue(new Date(), data.frequencyMinutes) : null,
    },
  });
  return schedule;
}

export async function getSchedules(patientId: string) {
  return prisma.checkInSchedule.findMany({
    where: { patientId },
    orderBy: { createdAt: "desc" },
  });
}

export async function getActiveSchedule(patientId: string) {
  return prisma.checkInSchedule.findFirst({
    where: { patientId, enabled: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateSchedule(scheduleId: string, data: {
  frequencyMinutes?: number;
  preferredLocalTime?: string;
  timeZone?: string;
  enabled?: boolean;
  nextScheduledAt?: Date;
}) {
  const schedule = await prisma.checkInSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) {
    throw new HttpError("Schedule not found", 404, "NOT_FOUND");
  }
  return prisma.checkInSchedule.update({
    where: { id: scheduleId },
    data,
  });
}

export async function deleteSchedule(scheduleId: string) {
  return prisma.checkInSchedule.delete({ where: { id: scheduleId } });
}

/**
 * Scheduler helper: find all due check-ins across enabled schedules.
 * Returns schedules whose nextScheduledAt <= now, respecting patient time zones.
 */
export async function findDueSchedules() {
  const now = new Date();
  const schedules = await prisma.checkInSchedule.findMany({
    where: { enabled: true, nextScheduledAt: { lte: now } },
    include: {
      patient: {
        select: {
          id: true, name: true, email: true, status: true,
          patientProfile: {
            select: { preferredLanguage: true, timeZone: true, monitoringEnabled: true },
          },
        },
      },
    },
  });
  return schedules;
}

export async function advanceSchedule(schedule: { id: string; frequencyMinutes: number; patientId: string }) {
  const next = computeNextDue(new Date(), schedule.frequencyMinutes);
  return prisma.checkInSchedule.update({
    where: { id: schedule.id },
    data: { nextScheduledAt: next },
  });
}

function computeNextDue(from: Date, frequencyMinutes: number): Date {
  const next = new Date(from.getTime());
  next.setMinutes(next.getMinutes() + frequencyMinutes);
  return next;
}

export { computeNextDue };

export const scheduleService = {
  createSchedule,
  getSchedules,
  getActiveSchedule,
  updateSchedule,
  deleteSchedule,
  findDueSchedules,
  advanceSchedule,
  computeNextDue,
};
