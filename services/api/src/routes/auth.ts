import { Router } from "express";
import { authService } from "../services/auth.service.js";
import { validate, validateParams } from "../middleware/validation.js";
import { authRateLimiter } from "../middleware/rateLimit.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { RegisterSchema, LoginSchema } from "@saathi/shared";

const router = Router();

router.post(
  "/register",
  authRateLimiter,
  validate(RegisterSchema),
  asyncHandler(async (req, res) => {
    const user = await authService.registerUser(req.body as any);
    res.status(201).json({ user });
  })
);

router.post(
  "/login",
  authRateLimiter,
  validate(LoginSchema),
  asyncHandler(async (req, res) => {
    const { user, tokens } = await authService.loginUser(req.body.email, req.body.password);
    res.json({ user, tokens });
  })
);

router.post(
  "/refresh",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as { refreshToken?: string };
    if (!refreshToken) {
      throw new HttpError("Refresh token required", 400, "VALIDATION_ERROR");
    }
    const { accessToken } = await authService.refreshAccessToken(refreshToken);
    res.json({ accessToken });
  })
);

router.get("/me", authenticate, asyncHandler(async (req: AuthRequest, res) => {
  const user = await authService.getMe(req.user!.userId);
  res.json({ user });
}));

router.patch("/me", authenticate, asyncHandler(async (req: AuthRequest, res) => {
  const { phone } = req.body as { phone?: string };
  const user = await prisma.user.update({
    where: { id: req.user!.userId },
    data: { phone: phone || null },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
  res.json({ user });
}));

export default router;
