import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { checkinService } from "../services/checkin.service.js";
import { z } from "zod";

const router = Router();

const idParam = z.object({ id: z.string().cuid() });

const createSessionBody = z.object({
  patientId: z.string().cuid(),
  scheduleId: z.string().cuid().optional(),
  scheduledAt: z.string().datetime().optional(),
  language: z.string().default("en"),
});

const completeBody = z.object({
  outcome: z.enum(["ROUTINE_COMPLETED", "CONCERN_REPORTED", "NO_RESPONSE", "ESCALATED"]),
  transcript: z.string().optional(),
  concernSignals: z.array(z.any()).optional(),
});

router.post(
  "/",
  authenticate,
  validate(createSessionBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId, scheduleId, scheduledAt, language } = req.body as any;
    // Patients can only create their own sessions
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const session = await checkinService.createCheckInSession({
      patientId,
      scheduleId,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : new Date(),
      language,
    });
    res.status(201).json({ session });
  })
);

router.get(
  "/",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const patientId = req.query.patientId as string | undefined;
    if (!patientId) {
      throw new HttpError("patientId query required", 400, "VALIDATION_ERROR");
    }
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const sessions = await checkinService.listSessions(patientId, {
      limit: 50,
      status: req.query.status as string | undefined,
    });
    res.json({ sessions });
  })
);

router.get(
  "/:id",
  authenticate,
  validateParams(idParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const session = await checkinService.getSession(id);
    if (req.user!.role === "PATIENT" && req.user!.userId !== session.patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    res.json({ session });
  })
);

router.post(
  "/:id/complete",
  authenticate,
  validateParams(idParam),
  validate(completeBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const session = await checkinService.getSession(id);
    if (req.user!.role === "PATIENT" && req.user!.userId !== session.patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const updated = await checkinService.completeSession(id, req.body);
    res.json({ session: updated });
  })
);

router.post(
  "/:id/start",
  authenticate,
  validateParams(idParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const session = await checkinService.getSession(id);
    if (req.user!.role === "PATIENT" && req.user!.userId !== session.patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const updated = await checkinService.startSession(id);
    res.json({ session: updated });
  })
);

export default router;
