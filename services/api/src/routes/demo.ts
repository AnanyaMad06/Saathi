import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate } from "../middleware/validation.js";
import { demoService } from "../services/demo.service.js";
import { z } from "zod";

const router = Router();

const scenarioBody = z.object({
  scenario: z.enum([
    "routine_checkin",
    "patient_reports_discomfort",
    "patient_requests_help",
    "missed_checkin",
    "caregiver_acknowledges",
    "location_denied",
    "voice_unavailable",
    "notification_failure",
    "emergency_sandbox",
  ]),
  patientId: z.string().cuid().optional(),
});

router.post(
  "/scenario",
  authenticate,
  validate(scenarioBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { scenario, patientId } = req.body as any;
    // Restrict non-admin users to their own patient context
    if (req.user!.role === "PATIENT" && patientId && req.user!.userId !== patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const result = await demoService.runScenario(scenario, patientId);
    res.json({ ...result, demo: true });
  })
);

export default router;
