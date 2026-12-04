import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt.js";
import { HttpError } from "./error.js";
import { logger } from "../logger.js";

export type AuthRequest = Request & {
  user?: { userId: string; email: string; role: string };
};

export function authenticate(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(new HttpError("Missing or invalid Authorization header", 401, "UNAUTHORIZED"));
    return;
  }
  const token = header.slice(7).trim();
  const result = verifyToken(token, process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-me");
  if ("error" in result) {
    next(new HttpError("Invalid or expired token", 401, "UNAUTHORIZED"));
    return;
  }
  req.user = result.payload;
  next();
}

export function authorize(...roles: string[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new HttpError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      logger.warn({ user: req.user, roles }, "insufficient role");
      next(new HttpError("Insufficient permissions", 403, "FORBIDDEN"));
      return;
    }
    next();
  };
}

/**
 * Ensures the authenticated user can only access the given patient's own data,
 * unless they are a linked caregiver or admin. Throws HttpError on failure.
 */
export async function requirePatientAccess(
  req: AuthRequest,
  patientId: string
): Promise<void> {
  if (!req.user) {
    throw new HttpError("Authentication required", 401, "UNAUTHORIZED");
  }
  if (req.user.role === "ADMIN" || req.user.userId === patientId) {
    return;
  }
  // Caregiver must be linked to the patient
  const { prisma } = await import("../lib/prisma.js");
  const link = await prisma.caregiverRelationship.findFirst({
    where: {
      patientId,
      caregiverId: req.user.userId,
      permissionStatus: "GRANTED",
    },
  });
  if (!link) {
    throw new HttpError("Not authorized for this patient", 403, "FORBIDDEN");
  }
}
