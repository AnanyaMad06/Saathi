import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { scheduleService } from "../services/schedule.service.js";
import { prisma } from "../lib/prisma.js";
import { z } from "zod";

const router = Router();

const idParam = z.object({ id: z.string().cuid() });
const patientParam = z.object({ patientId: z.string().cuid() });

const scheduleBody = z.object({
  frequencyMinutes: z.number().int().min(15).max(10080).default(60),
  preferredLocalTime: z.string().optional(),
  timeZone: z.string().default("Asia/Kolkata"),
  enabled: z.boolean().default(true),
});

async function requireScheduleAccess(req: any, scheduleId: string): Promise<string> {
  const schedule = await prisma.checkInSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) {
    throw new HttpError("Schedule not found", 404, "NOT_FOUND");
  }
  return schedule.patientId;
}

router.get(
  "/patients/:patientId/schedules",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = patientParam.parse(req.params);
    // self or linked caregiver
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const schedules = await scheduleService.getSchedules(patientId);
    res.json({ schedules });
  })
);

router.post(
  "/patients/:patientId/schedules",
  authenticate,
  validate(scheduleBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { patientId } = patientParam.parse(req.params);
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const schedule = await scheduleService.createSchedule(patientId, req.body);
    res.status(201).json({ schedule });
  })
);

router.patch(
  "/schedules/:id",
  authenticate,
  validateParams(idParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const patientId = await requireScheduleAccess(req, id);
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const updated = await scheduleService.updateSchedule(id, req.body);
    res.json({ schedule: updated });
  })
);

router.delete(
  "/schedules/:id",
  authenticate,
  validateParams(idParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const patientId = await requireScheduleAccess(req, id);
    if (req.user!.role === "PATIENT" && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    await scheduleService.deleteSchedule(id);
    res.json({ ok: true });
  })
);

export default router;
