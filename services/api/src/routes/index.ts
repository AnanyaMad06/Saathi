import { Router } from "express";
import authRoutes from "./auth.js";
import patientsRoutes from "./patients.js";
import schedulesRoutes from "./schedules.js";
import checkinsRoutes from "./checkins.js";
import voiceRoutes from "./voice.js";
import escalationsRoutes from "./escalations.js";
import locationRoutes from "./location.js";
import notificationsRoutes from "./notifications.js";
import demoRoutes from "./demo.js";
import healthRoutes from "./health.js";

const router = Router();

router.use("/api/v1/auth", authRoutes);
router.use("/api/v1/patients", patientsRoutes);
router.use("/api/v1", schedulesRoutes); // /patients/:id/schedules, /schedules/:id
router.use("/api/v1/checkins", checkinsRoutes);
router.use("/api/v1/voice", voiceRoutes);
router.use("/api/v1/escalations", escalationsRoutes);
router.use("/api/v1", locationRoutes); // /location, /patients/:id/location
router.use("/api/v1/notifications", notificationsRoutes);
router.use("/api/v1/demo", demoRoutes);
router.use("/api/v1", healthRoutes); // /health, /ready

export default router;
