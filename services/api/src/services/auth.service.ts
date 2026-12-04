import { prisma } from "../lib/prisma.js";
import { hashPassword, comparePassword } from "../utils/hash.js";
import { signAccessToken, signRefreshToken, verifyToken } from "../utils/jwt.js";
import { HttpError } from "../middleware/error.js";
import { logger } from "../logger.js";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function registerUser(data: {
  email: string;
  password: string;
  name: string;
  role: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    throw new HttpError("Email already registered", 409, "EMAIL_EXISTS");
  }

  const passwordHash = await hashPassword(data.password);
  const user = await prisma.user.create({
    data: {
      email: data.email,
      name: data.name,
      passwordHash,
      role: data.role as any,
      status: "ACTIVE",
    },
    select: { id: true, email: true, name: true, role: true, status: true },
  });

  // Initialize role-specific profile
  if (data.role === "PATIENT") {
    await prisma.patientProfile.create({
      data: { userId: user.id },
    });
  } else if (data.role === "CAREGIVER") {
    await prisma.caregiverProfile.create({
      data: { userId: user.id },
    });
  }

  await audit("REGISTER", user.id, "User", user.id, { role: data.role });
  return user;
}

export async function loginUser(email: string, password: string): Promise<{
  user: { id: string; email: string; name: string; role: string };
  tokens: AuthTokens;
}> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== "ACTIVE") {
    throw new HttpError("Invalid credentials", 401, "INVALID_CREDENTIALS");
  }
  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) {
    throw new HttpError("Invalid credentials", 401, "INVALID_CREDENTIALS");
  }

  const payload = { userId: user.id, email: user.email, role: user.role };
  const tokens: AuthTokens = {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };

  await audit("LOGIN", user.id, "User", user.id);
  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    tokens,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string }> {
  const secret = process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-me";
  const result = verifyToken(refreshToken, secret);
  if ("error" in result) {
    throw new HttpError("Invalid or expired refresh token", 401, "INVALID_CREDENTIALS");
  }
  const payload = result.payload;
  return { accessToken: signAccessToken({ userId: payload.userId, email: payload.email, role: payload.role }) };
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true, email: true, name: true, role: true, status: true, createdAt: true,
      patientProfile: true,
      caregiverProfile: true,
    },
  });
  if (!user) {
    throw new HttpError("User not found", 404, "NOT_FOUND");
  }
  return user;
}

export async function audit(
  action: string,
  actorId: string | undefined,
  resource: string,
  resourceId: string | undefined,
  metadata?: Record<string, unknown>
) {
  try {
    await prisma.auditEvent.create({
      data: {
        actorId,
        action,
        resource,
        resourceId,
        metadata: metadata ? JSON.stringify(metadata) : "{}",
      },
    });
  } catch (err) {
    logger.debug({ err, action }, "audit write failed");
  }
}

export const authService = {
  registerUser,
  loginUser,
  refreshAccessToken,
  getMe,
  audit,
};
