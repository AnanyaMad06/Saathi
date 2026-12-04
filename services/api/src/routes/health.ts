import { Router } from "express";
import { asyncHandler } from "../middleware/error.js";
import { prisma } from "../lib/prisma.js";
import { isDemoMode } from "../config.js";

const router = Router();

router.get(
  "/health",
  asyncHandler(async (_req, res) => {
    res.json({ status: "ok", service: "saathi-api", demo: isDemoMode() });
  })
);

router.get(
  "/ready",
  asyncHandler(async (_req, res) => {
    // Verify database connectivity
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ready", database: "connected", demo: isDemoMode() });
  })
);

export default router;
