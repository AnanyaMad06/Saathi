import { Router } from "express";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validateParams } from "../middleware/validation.js";
import { notificationService } from "../services/notification.service.js";
import { z } from "zod";

const router = Router();

const idParam = z.object({ id: z.string().cuid() });

router.get(
  "/",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const notifications = await notificationService.getNotificationsForUser(req.user!.userId);
    res.json({ notifications });
  })
);

router.post(
  "/test",
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const record = await notificationService.notifyCaregivers({
      recipientId: req.user!.userId,
      event: "TEST_NOTIFICATION",
      channel: "PUSH",
      payload: { message: "Saathi test notification", demo: true },
    });
    res.json({ notification: record, demo: true });
  })
);

router.post(
  "/:id/acknowledge",
  authenticate,
  validateParams(idParam),
  asyncHandler(async (req: AuthRequest, res) => {
    const { id } = idParam.parse(req.params);
    const notifications = await notificationService.getNotificationsForUser(req.user!.userId);
    const mine = notifications.find((n: { id: string }) => n.id === id);
    if (!mine) {
      throw new HttpError("Notification not found", 404, "NOT_FOUND");
    }
    await notificationService.acknowledgeNotification(id, req.user!.userId);
    res.json({ ok: true });
  })
);

export default router;
