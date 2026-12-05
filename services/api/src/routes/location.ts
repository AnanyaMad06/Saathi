import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { locationService } from "../services/location.service.js";
import { z } from "zod";

const router = Router();

const patientParam = z.object({ patientId: z.string().cuid() });

const locationBody = z.object({
  patientId: z.string().cuid(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().positive().optional(),
  consentContext: z.string().optional(),
  simulated: z.boolean().default(false),
});

router.post(
  "/location",
  authenticate,
  validate(locationBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = req.body as any;
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const location = await locationService.upsertLocation(patientId, req.body);
    res.status(201).json({ location });
  })
);

router.get(
  "/patients/:patientId/location",
  authenticate,
  validateParams(patientParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = patientParam.parse(req.params);
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const location = await locationService.getLatestLocation(patientId, req.user!.userId);
    res.json({ location });
  })
);

router.get(
  "/patients/:patientId/locations",
  authenticate,
  validateParams(patientParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = patientParam.parse(req.params);
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const locations = await locationService.getLocationsForPatient(patientId);
    res.json({ locations });
  })
);

router.post(
  "/location/revoke",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = req.body as { patientId?: string };
    if (!patientId) {
      throw new HttpError("patientId required", 400, "VALIDATION_ERROR");
    }
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    await locationService.revokeLocationSharing(patientId);
    res.json({ ok: true });
  })
);

export default router;
