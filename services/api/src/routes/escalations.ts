import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { escalationService } from "../services/escalation.service.js";
import { z } from "zod";

const router = Router();

const idParam = z.object({ id: z.string().cuid() });

const createEscalationBody = z.object({
  patientId: z.string().cuid(),
  sessionId: z.string().cuid().optional(),
  triggerCategory: z.string(),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  triggerEvidence: z.record(z.any()).default({}),
  status: z.string().optional(),
});

const ackBody = z.object({
  caregiverId: z.string().cuid(),
  followUpNotes: z.string().optional(),
});

const resolveBody = z.object({
  caregiverId: z.string().cuid(),
  resolutionDetails: z.string().min(1, "Resolution details are required"),
});

router.post(
  "/",
  authenticate,
  validate(createEscalationBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = req.body as any;
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const escalation = await escalationService.createEscalation(req.body);
    res.status(201).json({ escalation });
  })
);

router.get(
  "/",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const patientId = req.query.patientId as string | undefined;
    const caregiverId = req.query.caregiverId as string | undefined;
    if (req.user!.role === "PATIENT" && patientId && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const escalations = await escalationService.listEscalations(patientId, caregiverId);
    res.json({ escalations });
  })
);

router.get(
  "/:id",
  authenticate,
  validateParams(idParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const escalation = await escalationService.getEscalation(id);
    if (
      req.user!.role === "PATIENT" &&
      req.user!.userId !== escalation.patientId
    ) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    res.json({ escalation });
  })
);

router.post(
  "/:id/acknowledge",
  authenticate,
  validateParams(idParam),
  validate(ackBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const { caregiverId, followUpNotes } = req.body as any;
    if (req.user!.role === "CAREGIVER" || req.user!.role === "ADMIN") {
      // use authenticated caregiver id unless admin explicitly passes one
      const effectiveCaregiverId = req.user!.role === "ADMIN" ? caregiverId : req.user!.userId;
      const updated = await escalationService.acknowledgeEscalation(id, effectiveCaregiverId, { followUpNotes });
      res.json({ escalation: updated });
      return;
    }
    throw new HttpError("Only caregivers can acknowledge", 403, "FORBIDDEN");
  })
);

router.post(
  "/:id/resolve",
  authenticate,
  validateParams(idParam),
  validate(resolveBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const { caregiverId, resolutionDetails } = req.body as any;
    if (req.user!.role === "CAREGIVER" || req.user!.role === "ADMIN") {
      const effectiveCaregiverId = req.user!.role === "ADMIN" ? caregiverId : req.user!.userId;
      const updated = await escalationService.resolveEscalation(id, effectiveCaregiverId, { resolutionDetails });
      res.json({ escalation: updated });
      return;
    }
    throw new HttpError("Only caregivers can resolve", 403, "FORBIDDEN");
  })
);

export default router;
