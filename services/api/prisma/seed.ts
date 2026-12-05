import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const saltRounds = 10;
  const hash = (p: string) => bcrypt.hash(p, saltRounds);

  // Demo patient: Sarla Chavan
  const meera = await prisma.user.upsert({
    where: { email: "meera@example.com" },
    update: { name: "Sarla Chavan" },
    create: {
      email: "meera@example.com",
      name: "Sarla Chavan",
      passwordHash: await hash("Saathi@123"),
      role: "PATIENT",
      status: "ACTIVE",
    },
  });
  await prisma.patientProfile.upsert({
    where: { userId: meera.id },
    update: { preferredLanguage: "en" },
    create: {
      userId: meera.id,
      preferredLanguage: "en",
      timeZone: "Asia/Kolkata",
      monitoringEnabled: true,
      consentStatus: "GRANTED",
      checkInIntervalMinutes: 30,
      emergencyPreferences: JSON.stringify({ notifyCaregiver: true }),
    },
  });

  // Demo caregiver (Son)
  const caregiver = await prisma.user.upsert({
    where: { email: "caregiver@example.com" },
    update: { phone: "+918369575388" },
    create: {
      email: "caregiver@example.com",
      name: "Demo Caregiver (Son)",
      phone: "+918369575388",
      passwordHash: await hash("Saathi@123"),
      role: "CAREGIVER",
      status: "ACTIVE",
    },
  });
  await prisma.caregiverProfile.upsert({
    where: { userId: caregiver.id },
    update: {},
    create: { userId: caregiver.id },
  });

  // Admin
  await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      name: "Saathi Admin",
      passwordHash: await hash("Saathi@123"),
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  // Link caregiver <-> patient (granted + verified)
  await prisma.caregiverRelationship.upsert({
    where: { patientId_caregiverId: { patientId: meera.id, caregiverId: caregiver.id } },
    update: { permissionStatus: "GRANTED", verificationStatus: "VERIFIED" },
    create: {
      patientId: meera.id,
      caregiverId: caregiver.id,
      relationship: "Daughter",
      notificationPreferences: JSON.stringify({ push: true, email: true }),
      permissionStatus: "GRANTED",
      verificationStatus: "VERIFIED",
    },
  });

  // Active schedule (every 60 minutes)
  const schedule = await prisma.checkInSchedule.upsert({
    where: { id: "seed-schedule-" + meera.id },
    update: {},
    create: {
      id: "seed-schedule-" + meera.id,
      patientId: meera.id,
      frequencyMinutes: 60,
      preferredLocalTime: "09:00",
      timeZone: "Asia/Kolkata",
      enabled: true,
      nextScheduledAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });

  // A completed routine session
  const routine = await prisma.checkInSession.create({
    data: {
      patientId: meera.id,
      scheduleId: schedule.id,
      scheduledAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      completedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      status: "COMPLETED",
      language: "mr",
      transcript: JSON.stringify([
        { speaker: "ai", text: "Hello Meera, how are you feeling today?" },
        { speaker: "patient", text: "Mi thik ahe. Dhanyavad." },
      ]),
      concernSignals: JSON.stringify([]),
      outcome: "ROUTINE_COMPLETED",
    },
  });

  // A past escalation (concern) - acknowledged
  const escalation = await prisma.escalationEvent.create({
    data: {
      patientId: meera.id,
      sessionId: routine.id,
      triggerCategory: "CONCERNING_SYMPTOM",
      severity: "HIGH",
      triggerEvidence: JSON.stringify({ note: "seed: patient reported discomfort" }),
      status: "ACKNOWLEDGED",
      acknowledgedById: caregiver.id,
      acknowledgedAt: new Date(),
      resolutionDetails: "Spoke with Meera; she is resting. Followed up with family doctor.",
      resolvedAt: new Date(),
      retryCount: 0,
    },
  });
  await prisma.checkInSession.update({
    where: { id: routine.id },
    data: { escalation: { connect: { id: escalation.id } }, outcome: "CONCERN_REPORTED" },
  });

  // A location snapshot (simulated/demo)
  await prisma.locationSnapshot.create({
    data: {
      patientId: meera.id,
      latitude: 19.0760,
      longitude: 72.8777,
      accuracy: 10,
      consentContext: "escalation_sharing",
      sharingStatus: "authorized",
      simulated: true,
      capturedAt: new Date(),
    },
  });

  // A notification
  await prisma.notification.create({
    data: {
      recipientId: caregiver.id,
      event: "ESCALATION_CREATED",
      channel: "PUSH",
      status: "SENT",
      payload: JSON.stringify({
        escalationId: escalation.id,
        patientId: meera.id,
        patientName: meera.name,
        triggerCategory: "CONCERNING_SYMPTOM",
        severity: "HIGH",
      }),
      sentAt: new Date(),
    },
  });

  // Audit events
  await prisma.auditEvent.create({
    data: { actorId: meera.id, action: "SEED", resource: "User", resourceId: meera.id, metadata: "{}" },
  });
  await prisma.auditEvent.create({
    data: { actorId: caregiver.id, action: "SEED", resource: "User", resourceId: caregiver.id, metadata: "{}" },
  });

  console.log("Seed complete:");
  console.log("  Patient: meera@example.com / Saathi@123 (Meera Kulkarni)");
  console.log("  Caregiver: caregiver@example.com / Saathi@123 (Demo Caregiver)");
  console.log("  Admin: admin@example.com / Saathi@123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
