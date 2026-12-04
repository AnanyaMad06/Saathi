import { prisma } from "../lib/prisma.js";
import { HttpError } from "../middleware/error.js";
import { logger } from "../logger.js";

export type PatientProfileWithUser = {
  id: string;
  userId: string;
  preferredLanguage: string;
  timeZone: string;
  monitoringEnabled: boolean;
  consentStatus: string;
  checkInIntervalMinutes: number;
  user: { id: string; name: string; email: string };
};

export async function getOrCreatePatientProfile(userId: string) {
  let profile = await prisma.patientProfile.findUnique({ where: { userId } });
  if (!profile) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "PATIENT") {
      throw new HttpError("Patient not found", 404, "NOT_FOUND");
    }
    profile = await prisma.patientProfile.create({ data: { userId } });
  }
  return profile;
}

export async function updatePatientProfile(
  userId: string,
  data: {
    preferredLanguage?: string;
    timeZone?: string;
    checkInIntervalMinutes?: number;
    monitoringEnabled?: boolean;
    consentStatus?: string;
  }
) {
  const profile = await getOrCreatePatientProfile(userId);
  return prisma.patientProfile.update({
    where: { id: profile.id },
    data,
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}

export async function listPatientsForCaregiver(caregiverId: string) {
  const links = await prisma.caregiverRelationship.findMany({
    where: { caregiverId, permissionStatus: "GRANTED" },
    include: {
      patient: {
        select: {
          id: true, name: true, email: true, status: true,
          patientProfile: {
            select: {
              preferredLanguage: true, monitoringEnabled: true, consentStatus: true,
              checkInIntervalMinutes: true, timeZone: true,
            },
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
  return links.map((l) => ({
    relationshipId: l.id,
    relationship: l.relationship,
    verificationStatus: l.verificationStatus,
    notificationPreferences: l.notificationPreferences ? JSON.parse(l.notificationPreferences) : {},
    patient: l.patient,
  }));
}

export async function getPatientDetail(patientId: string, actorId: string) {
  const patient = await prisma.user.findUnique({
    where: { id: patientId, role: "PATIENT" },
    include: {
      patientProfile: true,
      relationshipsAsPatient: {
        include: { caregiver: { select: { id: true, name: true, email: true } } },
      },
    },
  });
  if (!patient) {
    throw new HttpError("Patient not found", 404, "NOT_FOUND");
  }
  return patient;
}

export async function recordConsent(userId: string, consentStatus: string) {
  const profile = await getOrCreatePatientProfile(userId);
  return prisma.patientProfile.update({
    where: { id: profile.id },
    data: { consentStatus },
  });
}

export const patientService = {
  getOrCreatePatientProfile,
  updatePatientProfile,
  listPatientsForCaregiver,
  getPatientDetail,
  recordConsent,
};
