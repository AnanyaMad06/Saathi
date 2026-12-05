import { Router } from "express";
import { authenticate, authorize, requirePatientAccess, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { patientService } from "../services/patient.service.js";
import { prisma } from "../lib/prisma.js";
import { z } from "zod";

const router = Router();

const idParam = z.object({ id: z.string().cuid() });

router.get(
  "/",
  authenticate,
  authorize("CAREGIVER", "ADMIN"),
  asyncHandler(async (req: AuthRequest, res) => {
    const caregiverId = req.user!.userId;
    const patients = await patientService.listPatientsForCaregiver(caregiverId);
    res.json({ patients });
  })
);

router.post(
  "/",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(async (req: AuthRequest, res) => {
    // Minimal patient creation; email/name/role handled by auth register normally.
    // This endpoint lets an admin create a patient profile placeholder.
    res.status(501).json({ error: { code: "NOT_IMPLEMENTED", message: "Use /auth/register to create patients" } });
  })
);

router.get(
  "/:id",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const actorId = req.user!.userId;
    const isSelf = req.user!.role === "PATIENT" && req.user!.userId === id;
    if (!isSelf && req.user!.role === "PATIENT") {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const patient = await patientService.getPatientDetail(id, actorId);
    res.json({ patient });
  })
);

router.patch(
  "/:id",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const actorId = req.user!.userId;
    if (req.user!.role === "PATIENT" && req.user!.userId !== id) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const data = req.body as any;
    const updated = await patientService.updatePatientProfile(id, data);
    res.json({ profile: updated });
  })
);

router.post(
  "/:id/consent",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const { consentStatus } = req.body as { consentStatus?: string };
    if (!consentStatus) {
      throw new HttpError("consentStatus required", 400, "VALIDATION_ERROR");
    }
    await patientService.recordConsent(id, consentStatus);
    res.json({ ok: true });
  })
);

// Caregiver relationship management (patient only, self)
router.post(
  "/:id/caregivers",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    if (req.user!.role !== "PATIENT" || req.user!.userId !== id) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const { email, relationship } = req.body as {
      email?: string;
      relationship?: string;
    };
    if (!email) throw new HttpError("Caregiver email required", 400, "VALIDATION_ERROR");
    const caregiver = await prisma.user.findUnique({ where: { email } });
    if (!caregiver || caregiver.role !== "CAREGIVER") {
      throw new HttpError("No caregiver found with that email", 404, "NOT_FOUND");
    }
    const link = await prisma.caregiverRelationship.upsert({
      where: { patientId_caregiverId: { patientId: id, caregiverId: caregiver.id } },
      update: { permissionStatus: "GRANTED", relationship: relationship || "Family" },
      create: {
        patientId: id,
        caregiverId: caregiver.id,
        relationship: relationship || "Family",
        permissionStatus: "GRANTED",
        verificationStatus: "PENDING",
      },
      include: { caregiver: { select: { id: true, name: true, email: true } } },
    });
    res.status(201).json({ relationship: link });
  })
);

router.patch(
  "/:id/caregivers/:relationshipId",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    if (req.user!.role !== "PATIENT" || req.user!.userId !== id) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const { relationshipId } = req.params;
    const link = await prisma.caregiverRelationship.findUnique({
      where: { id: relationshipId },
    });
    if (!link || link.patientId !== id) {
      throw new HttpError("Relationship not found", 404, "NOT_FOUND");
    }
    const updated = await prisma.caregiverRelationship.update({
      where: { id: relationshipId },
      data: {
        notificationPreferences: req.body?.notificationPreferences
          ? JSON.stringify(req.body.notificationPreferences)
          : link.notificationPreferences,
      },
      include: { caregiver: { select: { id: true, name: true, email: true } } },
    });
    res.json({ relationship: updated });
  })
);

router.delete(
  "/:id/caregivers/:relationshipId",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    if (req.user!.role !== "PATIENT" || req.user!.userId !== id) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const { relationshipId } = req.params;
    const link = await prisma.caregiverRelationship.findUnique({
      where: { id: relationshipId },
    });
    if (!link || link.patientId !== id) {
      throw new HttpError("Relationship not found", 404, "NOT_FOUND");
    }
    await prisma.caregiverRelationship.update({
      where: { id: relationshipId },
      data: { permissionStatus: "REVOKED" },
    });
    res.json({ ok: true });
  })
);

export default router;
