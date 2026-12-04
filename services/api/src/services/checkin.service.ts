import { prisma } from "../lib/prisma.js";
import { HttpError } from "../middleware/error.js";

export async function createCheckInSession(data: {
  patientId: string;
  scheduleId?: string;
  scheduledAt: Date;
  language: string;
}) {
  return prisma.checkInSession.create({
    data: {
      patientId: data.patientId,
      scheduleId: data.scheduleId ?? null,
      scheduledAt: data.scheduledAt,
      language: data.language,
      status: "SCHEDULED",
    },
  });
}

export async function getSession(sessionId: string, patientId?: string) {
  const where: any = { id: sessionId };
  if (patientId) where.patientId = patientId;
  const session = await prisma.checkInSession.findUnique({ where, include: { escalation: true } });
  if (!session) {
    throw new HttpError("Session not found", 404, "NOT_FOUND");
  }
  return session;
}

export async function listSessions(patientId: string, opts: { limit?: number; status?: string } = {}) {
  const where: any = { patientId };
  if (opts.status) where.status = opts.status;
  return prisma.checkInSession.findMany({
    where,
    orderBy: { scheduledAt: "desc" },
    take: opts.limit ?? 50,
    include: { escalation: { select: { id: true, status: true, triggerCategory: true, severity: true, createdAt: true } } },
  });
}

export async function completeSession(sessionId: string, data: {
  outcome: string;
  transcript?: string;
  concernSignals?: any[];
}) {
  const session = await prisma.checkInSession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new HttpError("Session not found", 404, "NOT_FOUND");
  }
  return prisma.checkInSession.update({
    where: { id: sessionId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      outcome: data.outcome as any,
      transcript: data.transcript ?? session.transcript,
      concernSignals: data.concernSignals ? JSON.stringify(data.concernSignals) : session.concernSignals,
    },
  });
}

export async function startSession(sessionId: string) {
  const session = await prisma.checkInSession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new HttpError("Session not found", 404, "NOT_FOUND");
  }
  return prisma.checkInSession.update({
    where: { id: sessionId },
    data: { status: "STARTED", startedAt: new Date() },
  });
}

export async function markMissed(sessionId: string) {
  return prisma.checkInSession.update({
    where: { id: sessionId },
    data: { status: "MISSED", outcome: "NO_RESPONSE" as any },
  });
}

export const checkinService = {
  createCheckInSession,
  getSession,
  listSessions,
  completeSession,
  startSession,
  markMissed,
};
