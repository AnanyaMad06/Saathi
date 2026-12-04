import { Router } from "express";
import { authenticate, authorize, requirePatientAccess, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { patientService } from "../services/patient.service.js";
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

export default router;
