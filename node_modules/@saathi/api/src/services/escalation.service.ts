import { prisma } from "../lib/prisma.js";
import { HttpError } from "../middleware/error.js";
import { notifyCaregivers } from "./notification.service.js";
import { audit } from "./auth.service.js";

export async function createEscalation(data: {
  patientId: string;
  sessionId?: string;
  triggerCategory: string;
  severity: string;
  triggerEvidence: Record<string, unknown>;
  status?: string;
}) {
  const existing = await prisma.escalationEvent.findFirst({
    where: {
      patientId: data.patientId,
      status: { in: ["CREATED", "NOTIFIED"] },
    },
    orderBy: { createdAt: "desc" },
  });
  // Avoid duplicate active escalations for the same patient
  if (existing) {
    return existing;
  }

  const escalation = await prisma.escalationEvent.create({
    data: {
      patientId: data.patientId,
      sessionId: data.sessionId ?? null,
      triggerCategory: data.triggerCategory as any,
      severity: data.severity as any,
      triggerEvidence: JSON.stringify(data.triggerEvidence),
      status: data.status || "CREATED",
    },
    include: { patient: { select: { id: true, name: true, email: true } } },
  });

  await audit("ESCALATION_CREATED", undefined, "EscalationEvent", escalation.id, {
    patientId: data.patientId,
    triggerCategory: data.triggerCategory,
    severity: data.severity,
  });

  // Notify linked caregivers (fire-and-forget style but awaited here)
  try {
    await notifyCaregiversAboutEscalation(escalation);
  } catch (err) {
    // notification failure should not roll back escalation
    console.error("escalation notification failed:", err);
  }

  return escalation;
}

async function notifyCaregiversAboutEscalation(escalation: any) {
  const links = await prisma.caregiverRelationship.findMany({
    where: { patientId: escalation.patientId, permissionStatus: "GRANTED" },
    include: { caregiver: true },
  });
  for (const link of links) {
    await notifyCaregivers({
      recipientId: link.caregiver.id,
      event: "ESCALATION_CREATED",
      channel: "PUSH",
      payload: {
        escalationId: escalation.id,
        patientId: escalation.patientId,
        patientName: escalation.patient.name,
        triggerCategory: escalation.triggerCategory,
        severity: escalation.severity,
        createdAt: escalation.createdAt,
      },
    });
  }
}

export async function listEscalations(patientId?: string, caregiverId?: string) {
  const where: any = {};
  if (patientId) where.patientId = patientId;
  if (caregiverId) {
    // escalations for patients this caregiver is linked to
    const links = await prisma.caregiverRelationship.findMany({
      where: { caregiverId, permissionStatus: "GRANTED" },
      select: { patientId: true },
    });
    where.patientId = { in: links.map((l) => l.patientId) };
  }
  return prisma.escalationEvent.findMany({
    where,
    include: {
      patient: { select: { id: true, name: true, email: true } },
      acknowledgedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getEscalation(escalationId: string, actorId?: string) {
  const esc = await prisma.escalationEvent.findUnique({
    where: { id: escalationId },
    include: {
      patient: { select: { id: true, name: true, email: true } },
      acknowledgedBy: { select: { id: true, name: true } },
      session: { select: { id: true, status: true, language: true } },
    },
  });
  if (!esc) {
    throw new HttpError("Escalation not found", 404, "NOT_FOUND");
  }
  return esc;
}

export async function acknowledgeEscalation(
  escalationId: string,
  caregiverId: string,
  data: { followUpNotes?: string }
) {
  const esc = await prisma.escalationEvent.findUnique({ where: { id: escalationId } });
  if (!esc) {
    throw new HttpError("Escalation not found", 404, "NOT_FOUND");
  }
  // Verify caregiver is linked to patient
  const link = await prisma.caregiverRelationship.findFirst({
    where: { patientId: esc.patientId, caregiverId, permissionStatus: "GRANTED" },
  });
  if (!link) {
    throw new HttpError("Not authorized for this escalation", 403, "FORBIDDEN");
  }

  return prisma.escalationEvent.update({
    where: { id: escalationId },
    data: {
      status: "ACKNOWLEDGED",
      acknowledgedById: caregiverId,
      acknowledgedAt: new Date(),
      resolutionDetails: data.followUpNotes ?? esc.resolutionDetails,
    },
    include: { patient: { select: { id: true, name: true } }, acknowledgedBy: { select: { id: true, name: true } } },
  });
}

export async function resolveEscalation(
  escalationId: string,
  caregiverId: string,
  data: { resolutionDetails: string }
) {
  const esc = await prisma.escalationEvent.findUnique({ where: { id: escalationId } });
  if (!esc) {
    throw new HttpError("Escalation not found", 404, "NOT_FOUND");
  }
  const link = await prisma.caregiverRelationship.findFirst({
    where: { patientId: esc.patientId, caregiverId, permissionStatus: "GRANTED" },
  });
  if (!link) {
    throw new HttpError("Not authorized for this escalation", 403, "FORBIDDEN");
  }

  return prisma.escalationEvent.update({
    where: { id: escalationId },
    data: {
      status: "RESOLVED",
      acknowledgedById: caregiverId,
      acknowledgedAt: new Date(),
      resolutionDetails: data.resolutionDetails,
      resolvedAt: new Date(),
    },
    include: { patient: { select: { id: true, name: true } }, acknowledgedBy: { select: { id: true, name: true } } },
  });
}

export const escalationService = {
  createEscalation,
  listEscalations,
  getEscalation,
  acknowledgeEscalation,
  resolveEscalation,
};
