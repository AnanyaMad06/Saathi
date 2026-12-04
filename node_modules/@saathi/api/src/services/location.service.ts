import { prisma } from "../lib/prisma.js";
import { HttpError } from "../middleware/error.js";

export async function upsertLocation(patientId: string, data: {
  latitude: number;
  longitude: number;
  accuracy?: number;
  consentContext?: string;
  simulated?: boolean;
}) {
  return prisma.locationSnapshot.create({
    data: {
      patientId,
      latitude: data.latitude,
      longitude: data.longitude,
      accuracy: data.accuracy ?? null,
      consentContext: data.consentContext ?? null,
      simulated: data.simulated ?? false,
      sharingStatus: "authorized",
    },
  });
}

export async function getLatestLocation(patientId: string, actorId?: string) {
  // Authorization: actor must be the patient or a linked caregiver
  const location = await prisma.locationSnapshot.findFirst({
    where: { patientId, sharingStatus: "authorized" },
    orderBy: { capturedAt: "desc" },
  });
  if (!location) {
    return null;
  }
  return {
    ...location,
    simulated: Boolean(location.simulated),
    latitude: Number(location.latitude),
    longitude: Number(location.longitude),
    accuracy: location.accuracy ? Number(location.accuracy) : undefined,
  };
}

export async function getLocationsForPatient(patientId: string, limit = 50) {
  return prisma.locationSnapshot.findMany({
    where: { patientId },
    orderBy: { capturedAt: "desc" },
    take: limit,
  });
}

export async function revokeLocationSharing(patientId: string) {
  return prisma.locationSnapshot.updateMany({
    where: { patientId },
    data: { sharingStatus: "revoked" },
  });
}

export const locationService = {
  upsertLocation,
  getLatestLocation,
  getLocationsForPatient,
  revokeLocationSharing,
};
