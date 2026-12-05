import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validate, validateParams } from "../middleware/validation.js";
import { voiceService } from "../services/voice.service.js";
import { checkinService } from "../services/checkin.service.js";
import { getTwilioCallStatus, placeTwilioVoiceCall } from "../providers/notification/real.js";
import { z } from "zod";

const router = Router();

const idParam = z.object({ id: z.string().cuid() });

const transcribeBody = z.object({
  sessionId: z.string().cuid(),
  language: z.string().default("en"),
  audioBase64: z.string().optional(),
  text: z.string().optional(),
});

const respondBody = z.object({
  sessionId: z.string().cuid(),
  transcript: z.string().min(1, "Transcript is required"),
  language: z.string().default("en"),
});

const synthesizeBody = z.object({
  text: z.string().min(1),
  language: z.string().default("en"),
});

router.post(
  "/transcribe",
  authenticate,
  validate(transcribeBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { sessionId, language, audioBase64, text } = req.body as any;
    const session = await checkinService.getSession(sessionId);
    if (req.user!.role === "PATIENT" && req.user!.userId !== session.patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const result = await voiceService.transcribeVoice({ sessionId, language, audioBase64, text });
    res.json({ ...result, demo: true });
  })
);

router.post(
  "/respond",
  authenticate,
  validate(respondBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { sessionId, transcript, language } = req.body as any;
    const session = await checkinService.getSession(sessionId);
    if (req.user!.role === "PATIENT" && req.user!.userId !== session.patientId) {
      throw new HttpError("Not authorized", 403, "FORBIDDEN");
    }
    const result = await voiceService.respondToVoice({ sessionId, transcript, language });
    res.json(result);
  })
);

router.post(
  "/synthesize",
  authenticate,
  validate(synthesizeBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { text, language } = req.body as any;
    const result = await voiceService.synthesizeVoice({ text, language });
    res.json(result);
  })
);

router.get(
  "/providers",
  authenticate,
  asyncHandler(async (_req, res) => {
    res.json({ providers: voiceService.getProviderNames(), demo: true });
  })
);

const emergencyCallBody = z.object({
  toPhone: z.string().min(8),
  message: z.string().min(1).max(500),
});

router.post(
  "/emergency-call",
  authenticate,
  validate(emergencyCallBody),
  asyncHandler(async (req: AuthRequest, res) => {
    const { toPhone, message } = req.body as { toPhone: string; message: string };
    const result = await placeTwilioVoiceCall(toPhone, message);
    res.json(result);
  })
);

router.get(
  "/call-status/:callSid",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const result = await getTwilioCallStatus(String(req.params.callSid));
    res.json(result);
  })
);

export default router;
